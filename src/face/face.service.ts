import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  RekognitionClient,
  CreateCollectionCommand,
  DescribeCollectionCommand,
  IndexFacesCommand,
  SearchFacesByImageCommand,
  ResourceAlreadyExistsException,
} from '@aws-sdk/client-rekognition';
import { PrismaService } from '../prisma/prisma.service';
import {
  FaceCheckInResult,
  FaceRegisterResult,
} from './interfaces/face.interface';


@Injectable()
export class FaceService implements OnModuleInit {
  private readonly logger = new Logger(FaceService.name);
  private client: RekognitionClient;
  private readonly collectionId: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly region: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID', '');
    this.secretAccessKey = this.configService.get<string>(
      'AWS_SECRET_ACCESS_KEY',
      '',
    );
    this.region = this.configService.get<string>(
      'AWS_REGION',
      'ap-southeast-1',
    );
    this.collectionId = this.configService.get<string>(
      'AWS_REKOGNITION_COLLECTION_ID',
      'omnigym_faces',
    );
  }


  async onModuleInit(): Promise<void> {
    if (!this.accessKeyId || !this.secretAccessKey) {
      this.logger.warn(
        'AWS_ACCESS_KEY_ID hoặc AWS_SECRET_ACCESS_KEY chưa được cấu hình đầy đủ trong file .env',
      );
      return;
    }

    try {
      this.client = new RekognitionClient({
        region: this.region,
        credentials: {
          accessKeyId: this.accessKeyId,
          secretAccessKey: this.secretAccessKey,
        },
      });
      this.logger.log('Khởi tạo AWS RekognitionClient thành công.');

      await this.ensureCollectionCreated();
    } catch (error: any) {
      this.logger.error(
        `Lỗi khi khởi tạo AWS RekognitionClient hoặc cấu hình Collection: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Đảm bảo Collection đã tồn tại trên AWS Rekognition.
   * Nếu chưa có thì tự động tạo mới.
   */
  async ensureCollectionCreated(): Promise<void> {
    try {
      await this.client.send(
        new DescribeCollectionCommand({
          CollectionId: this.collectionId,
        }),
      );
      this.logger.log(`AWS Collection "${this.collectionId}" đã tồn tại sẵn.`);
    } catch (error: any) {
      if (
        error instanceof ResourceAlreadyExistsException ||
        error.name === 'ResourceAlreadyExistsException'
      ) {
        this.logger.log(`AWS Collection "${this.collectionId}" đã sẵn sàng.`);
        return;
      }

      if (
        error.name === 'ResourceNotFoundException' ||
        error.$metadata?.httpStatusCode === 404
      ) {
        this.logger.log(
          `AWS Collection "${this.collectionId}" chưa tồn tại. Đang tiến hành tạo mới...`,
        );
        try {
          await this.client.send(
            new CreateCollectionCommand({
              CollectionId: this.collectionId,
            }),
          );
          this.logger.log(`Tạo AWS Collection "${this.collectionId}" thành công.`);
        } catch (createErr: any) {
          if (
            createErr instanceof ResourceAlreadyExistsException ||
            createErr.name === 'ResourceAlreadyExistsException'
          ) {
            return;
          }
          throw createErr;
        }
      } else {
        throw error;
      }
    }
  }

  /**
   * Đăng ký khuôn mặt mới cho hội viên:
   * 1. Index khuôn mặt vào AWS Rekognition Collection.
   * 2. Gán userId (mã định danh hội viên) vào ExternalImageId.
   *
   * @param userId Mã định danh hội viên (ID hoặc UUID)
   * @param imageBuffer Buffer dữ liệu hình ảnh
   * @returns Thông tin personId (FaceId) và trạng thái
   */
  async registerFace(
    userId: string,
    imageBuffer: Buffer,
  ): Promise<FaceRegisterResult> {
    this.validateClientInitialized();

    if (!imageBuffer || imageBuffer.length === 0) {
      throw new BadRequestException('Ảnh cung cấp không hợp lệ hoặc bị rỗng.');
    }

    try {
      const command = new IndexFacesCommand({
        CollectionId: this.collectionId,
        Image: { Bytes: imageBuffer },
        ExternalImageId: userId,
        MaxFaces: 1,
        QualityFilter: 'HIGH', // Yêu cầu tiêu chuẩn chất lượng cao nhất của AWS
        DetectionAttributes: ['DEFAULT'],
      });

      const response = await this.client.send(command);

      // Nếu ảnh bị từ chối do chất lượng kém (mờ, tối, góc quá nghiêng...)
      if (response.UnindexedFaces && response.UnindexedFaces.length > 0) {
        const reasons = response.UnindexedFaces[0].Reasons || [];
        const reasonDescriptions: Record<string, string> = {
          LOW_SHARPNESS: 'Ảnh bị mờ, không đủ độ nét',
          LOW_BRIGHTNESS: 'Ảnh quá tối hoặc thiếu sáng',
          EXTREME_POSE: 'Góc chụp khuôn mặt quá nghiêng (vui lòng nhìn thẳng vào camera)',
          LOW_CONFIDENCE: 'Độ tin cậy nhận diện khuôn mặt quá thấp',
          SMALL_BOUNDING_BOX: 'Khuôn mặt quá nhỏ so với khung hình',
          EXCEEDS_MAX_FACES: 'Phát hiện nhiều hơn 1 khuôn mặt trong khung hình',
        };

        const translatedReasons = reasons
          .map((r) => reasonDescriptions[r] || r)
          .join(', ');

        throw new BadRequestException(
          `Ảnh không đạt tiêu chuẩn đăng ký: ${translatedReasons || 'Chất lượng ảnh không đạt chuẩn'}. Vui lòng chụp lại ảnh chân dung rõ nét hơn.`,
        );
      }

      if (!response.FaceRecords || response.FaceRecords.length === 0) {
        throw new BadRequestException(
          'Không tìm thấy khuôn mặt rõ ràng trong ảnh đăng ký. Vui lòng thử lại với ảnh rõ nét hơn.',
        );
      }

      const faceRecord = response.FaceRecords[0];
      const face = faceRecord.Face;
      const faceDetail = faceRecord.FaceDetail;
      const faceId = face?.FaceId || '';


      // Kiểm tra góc xoay đầu (Pose: Yaw = trái/phải, Pitch = lên/xuống)
      if (faceDetail?.Pose) {
        const yaw = Math.abs(faceDetail.Pose.Yaw || 0);
        const pitch = Math.abs(faceDetail.Pose.Pitch || 0);

        // Góc quay trái/phải > 25 độ hoặc ngửa/cúi > 25 độ -> Chặn ngay
        if (yaw > 25 || pitch > 25) {
          // Xóa face vừa thêm vì không đạt chuẩn góc chụp
          if (faceId) {
            try {
              const { DeleteFacesCommand } = await import('@aws-sdk/client-rekognition');
              await this.client.send(
                new DeleteFacesCommand({
                  CollectionId: this.collectionId,
                  FaceIds: [faceId],
                }),
              );
            } catch (delErr) {
              this.logger.warn(`Không thể xóa faceId ${faceId} sau khi vi phạm góc nghiêng:`, delErr);
            }
          }

          throw new BadRequestException(
            `Khuôn mặt chụp quá nghiêng (Góc nghiêng ngang: ${yaw.toFixed(1)}°, dọc: ${pitch.toFixed(1)}°). Vui lòng nhìn THẲNG vào camera để đăng ký.`,
          );
        }
      }

      // AWS Rekognition lưu ExternalImageId là userId trực tiếp trên Rekognition Collection
      this.logger.log(`Đã đăng ký Face ID [${faceId}] cho Account [${userId}] trên AWS Rekognition.`);

      return {
        personId: faceId,
        userId: userId,
        message: 'Đăng ký khuôn mặt thành công vào hệ thống và AWS Rekognition.',
      };

    } catch (error: any) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error(
        `Lỗi khi đăng ký khuôn mặt cho user ${userId}: ${error.message}`,
        error.stack,
      );

      if (
        error.name === 'InvalidImageFormatException' ||
        error.name === 'InvalidParameterException'
      ) {
        throw new BadRequestException(
          `Ảnh không hợp lệ hoặc không phát hiện khuôn mặt: ${error.message}`,
        );
      }

      throw new InternalServerErrorException(
        `Lỗi hệ thống khi đăng ký khuôn mặt trên AWS Rekognition: ${error.message}`,
      );
    }
  }

  /**
   * Nhận diện và điểm danh qua khuôn mặt:
   * 1. Tìm kiếm khuôn mặt tương đồng trong Collection (FaceMatchThreshold >= 80%).
   * 2. Lấy thông tin User (ExternalImageId) và trả về confidence score.
   *
   * @param imageBuffer Buffer dữ liệu hình ảnh chụp từ camera
   * @returns Kết quả điểm danh gồm userId, personId và độ tin cậy
   */
  async checkIn(imageBuffer: Buffer): Promise<FaceCheckInResult> {
    this.validateClientInitialized();

    if (!imageBuffer || imageBuffer.length === 0) {
      throw new BadRequestException('Ảnh cung cấp không hợp lệ hoặc bị rỗng.');
    }

    try {
      const command = new SearchFacesByImageCommand({
        CollectionId: this.collectionId,
        Image: { Bytes: imageBuffer },
        FaceMatchThreshold: 80.0, // Ngưỡng chính xác tối thiểu 80%
        MaxFaces: 1,
      });

      const response = await this.client.send(command);
      const matches = response.FaceMatches;

      if (!matches || matches.length === 0) {
        throw new NotFoundException(
          'Không nhận diện được khuôn mặt khớp với bất kỳ hội viên nào trong hệ thống (độ tin cậy < 80%).',
        );
      }

      const bestMatch = matches[0];
      const matchedUserId = bestMatch.Face?.ExternalImageId || 'Unknown';
      const faceId = bestMatch.Face?.FaceId || '';
      const confidence = bestMatch.Similarity || 0;

      this.logger.log(
        `Check-in thành công: User [${matchedUserId}], FaceId [${faceId}], Similarity [${confidence}%]`,
      );

      return {
        userId: matchedUserId,
        personId: faceId,
        confidence: confidence / 100, // Đưa về thang điểm 0 - 1 tương thích với format cũ
        message: 'Điểm danh khuôn mặt thành công.',
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error(
        `Lỗi khi nhận diện check-in: ${error.message}`,
        error.stack,
      );

      if (error.name === 'InvalidParameterException') {
        throw new BadRequestException(
          'Không tìm thấy khuôn mặt nào trong ảnh chụp. Vui lòng nhìn thẳng vào camera và thử lại.',
        );
      }

      throw new InternalServerErrorException(
        `Lỗi hệ thống khi xử lý nhận diện khuôn mặt: ${error.message}`,
      );
    }
  }

  private validateClientInitialized(): void {
    if (!this.client) {
      throw new HttpException(
        'AWS RekognitionClient chưa được khởi tạo. Vui lòng kiểm tra lại cấu hình AWS_ACCESS_KEY_ID và AWS_SECRET_ACCESS_KEY trong file .env.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }
}


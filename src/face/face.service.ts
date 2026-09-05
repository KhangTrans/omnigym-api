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
import { FaceClient, FaceModels } from '@azure/cognitiveservices-face';
import { ApiKeyCredentials } from '@azure/ms-rest-js';
import { Readable } from 'stream';
import {
  FaceCheckInResult,
  FaceRegisterResult,
} from './interfaces/face.interface';

interface AzureRestError extends Error {
  statusCode?: number;
  code?: string;
  body?: {
    error?: {
      code?: string;
      message?: string;
    };
  };
}

@Injectable()
export class FaceService implements OnModuleInit {
  private readonly logger = new Logger(FaceService.name);
  private client: FaceClient;
  private readonly groupId: string;
  private readonly endpoint: string;
  private readonly key: string;

  constructor(private readonly configService: ConfigService) {
    this.key = this.configService.get<string>('AZURE_FACE_KEY', '');
    this.endpoint = this.configService.get<string>('AZURE_FACE_ENDPOINT', '');
    this.groupId = this.configService.get<string>(
      'AZURE_FACE_GROUP_ID',
      'omnigym-members-group',
    );
  }

  async onModuleInit(): Promise<void> {
    if (!this.key || !this.endpoint) {
      this.logger.warn(
        'AZURE_FACE_KEY hoặc AZURE_FACE_ENDPOINT chưa được cấu hình đầy đủ trong file .env',
      );
      return;
    }

    try {
      const credentials = new ApiKeyCredentials({
        inHeader: { 'Ocp-Apim-Subscription-Key': this.key },
      });
      this.client = new FaceClient(credentials, this.endpoint);
      this.logger.log('Khởi tạo Azure FaceClient thành công.');

      await this.ensureGroupCreated();
    } catch (error) {
      const err = error as AzureRestError;
      this.logger.error(
        `Lỗi khi khởi tạo Azure FaceClient hoặc cấu hình LargePersonGroup: ${err.message}`,
        err.stack,
      );
    }
  }

  /**
   * Đảm bảo LargePersonGroup đã tồn tại trên Azure Face API.
   * Nếu nhận mã 404 (chưa tồn tại) thì tiến hành tạo mới với recognition_04.
   */
  async ensureGroupCreated(): Promise<void> {
    try {
      await this.client.largePersonGroup.get(this.groupId);
      this.logger.log(`LargePersonGroup "${this.groupId}" đã tồn tại.`);
    } catch (error) {
      const err = error as AzureRestError;
      const isNotFound =
        err.statusCode === 404 ||
        err.code === 'LargePersonGroupNotFound' ||
        err.body?.error?.code === 'LargePersonGroupNotFound';

      if (isNotFound) {
        this.logger.log(
          `LargePersonGroup "${this.groupId}" chưa tồn tại. Đang tiến hành tạo mới...`,
        );
        await this.client.largePersonGroup.create(
          this.groupId,
          'OmniGym Members Large Person Group',
          {
            recognitionModel: 'recognition_04',
            userData: 'OmniGym Face Recognition Service',
          },
        );
        this.logger.log(`Tạo LargePersonGroup "${this.groupId}" thành công.`);
      } else {
        throw err;
      }
    }
  }

  /**
   * Đăng ký khuôn mặt mới cho hội viên:
   * 1. Tạo Person trong LargePersonGroup.
   * 2. Thêm ảnh khuôn mặt từ Buffer (detectionModel: 'detection_03').
   * 3. Huấn luyện (train) LargePersonGroup.
   *
   * @param userId Mã định danh hội viên (ID hoặc UUID)
   * @param imageBuffer Buffer dữ liệu hình ảnh
   * @returns Thông tin personId và trạng thái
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
      // 1. Tạo Person trong nhóm
      const person: FaceModels.Person =
        await this.client.largePersonGroupPerson.create(this.groupId, {
          name: userId,
          userData: JSON.stringify({
            userId,
            registeredAt: new Date().toISOString(),
          }),
        });

      const personId = person.personId;

      // 2. Thêm khuôn mặt vào Person từ Stream Buffer
      await this.client.largePersonGroupPerson.addFaceFromStream(
        this.groupId,
        personId,
        () => Readable.from(imageBuffer),
        {
          detectionModel: 'detection_03',
        },
      );

      // 3. Huấn luyện LargePersonGroup để cập nhật model
      await this.client.largePersonGroup.train(this.groupId);

      this.logger.log(
        `Đăng ký khuôn mặt thành công cho User [${userId}] với Person ID [${personId}].`,
      );

      return {
        personId,
        userId,
        message: 'Đăng ký khuôn mặt và huấn luyện mô hình thành công.',
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      const err = error as AzureRestError;
      this.logger.error(
        `Lỗi khi đăng ký khuôn mặt cho user ${userId}: ${err.message}`,
        err.stack,
      );

      if (err.statusCode === 400 || err.code === 'InvalidImage') {
        throw new BadRequestException(
          `Không thể phát hiện khuôn mặt hợp lệ trong ảnh đăng ký: ${err.body?.error?.message || err.message}`,
        );
      }

      throw new InternalServerErrorException(
        `Lỗi hệ thống khi đăng ký khuôn mặt trên Azure Face API: ${err.body?.error?.message || err.message}`,
      );
    }
  }

  /**
   * Nhận diện và điểm danh qua khuôn mặt:
   * 1. Detect khuôn mặt từ ảnh truyền vào (lấy faceId).
   * 2. Identify khuôn mặt đối chiếu với LargePersonGroup (ngưỡng threshold 0.75).
   * 3. Lấy thông tin Person và trả về userId cùng confidence score.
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
      // 1. Detect Face trong ảnh
      const detectedFaces: FaceModels.DetectedFace[] =
        await this.client.face.detectWithStream(
          () => Readable.from(imageBuffer),
          {
            returnFaceId: true,
            recognitionModel: 'recognition_04',
            detectionModel: 'detection_03',
          },
        );

      if (
        !detectedFaces ||
        detectedFaces.length === 0 ||
        !detectedFaces[0].faceId
      ) {
        throw new BadRequestException(
          'Không tìm thấy khuôn mặt nào trong ảnh chụp. Vui lòng thử lại với góc chụp rõ nét hơn.',
        );
      }

      const faceId = detectedFaces[0].faceId;

      // 2. Identify khuôn mặt trong LargePersonGroup
      const identifyResults: FaceModels.IdentifyResult[] =
        await this.client.face.identify([faceId], {
          largePersonGroupId: this.groupId,
          confidenceThreshold: 0.75,
          maxNumOfCandidatesReturned: 1,
        });

      if (
        !identifyResults ||
        identifyResults.length === 0 ||
        !identifyResults[0].candidates ||
        identifyResults[0].candidates.length === 0
      ) {
        throw new NotFoundException(
          'Không nhận diện được khuôn mặt khớp với bất kỳ hội viên nào trong hệ thống (độ tin cậy < 0.75).',
        );
      }

      const bestCandidate: FaceModels.IdentifyCandidate =
        identifyResults[0].candidates[0];

      // 3. Lấy thông tin Person từ LargePersonGroup
      const person: FaceModels.Person =
        await this.client.largePersonGroupPerson.get(
          this.groupId,
          bestCandidate.personId,
        );

      this.logger.log(
        `Check-in thành công: User [${person.name}], PersonId [${person.personId}], Confidence [${bestCandidate.confidence}]`,
      );

      return {
        userId: person.name || 'Unknown',
        personId: person.personId,
        confidence: bestCandidate.confidence,
        message: 'Điểm danh khuôn mặt thành công.',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      const err = error as AzureRestError;
      this.logger.error(
        `Lỗi khi nhận diện check-in: ${err.message}`,
        err.stack,
      );

      throw new InternalServerErrorException(
        `Lỗi hệ thống khi xử lý nhận diện khuôn mặt: ${err.body?.error?.message || err.message}`,
      );
    }
  }

  private validateClientInitialized(): void {
    if (!this.client) {
      throw new HttpException(
        'Azure FaceClient chưa được khởi tạo. Vui lòng kiểm tra lại cấu hình AZURE_FACE_KEY và AZURE_FACE_ENDPOINT trong file .env.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }
}

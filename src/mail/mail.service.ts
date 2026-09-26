import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private configService: ConfigService) {
    const host = this.configService.get<string>('MAIL_HOST');
    const port = this.configService.get<number>('MAIL_PORT', 587);
    const user = this.configService.get<string>('MAIL_USER');
    const pass = this.configService.get<string>('MAIL_PASS');

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: Number(port) === 465,
      auth: {
        user,
        pass,
      },
    });
  }

  async sendMail(to: string, subject: string, html: string): Promise<boolean> {
    const from = this.configService.get<string>(
      'MAIL_FROM',
      '"OmniGym" <no-reply@omnigym.com>',
    );

    try {
      await this.transporter.sendMail({
        from,
        to,
        subject,
        html,
      });
      this.logger.log(`📧 Email sent successfully to ${to}`);
      return true;
    } catch (error) {
      this.logger.error(`❌ Failed to send email to ${to}: ${error.message}`);
      return false;
    }
  }

  async sendOtpMail(to: string, otp: string): Promise<boolean> {
    const subject = 'OmniGym - Mã xác thực OTP đăng ký tài khoản';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #4A90E2; margin: 0;">OmniGym</h2>
          <p style="color: #777777; font-size: 14px; margin: 5px 0 0 0;">Hệ thống quản lý phòng tập Gym</p>
        </div>
        <hr style="border: 0; border-top: 1px solid #eeeeee; margin-bottom: 20px;" />
        <p>Xin chào,</p>
        <p>Bạn đang thực hiện đăng ký tài khoản tại <strong>OmniGym</strong>. Vui lòng sử dụng mã xác thực OTP dưới đây để hoàn tất quá trình đăng ký:</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #4A90E2; background-color: #f5f7fa; padding: 10px 20px; border-radius: 5px; border: 1px dashed #4A90E2;">
            ${otp}
          </span>
        </div>
        <p style="color: #ff3b30; font-size: 13px;"><strong>Lưu ý:</strong> Mã OTP này có hiệu lực trong vòng <strong>5 phút</strong>. Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
        <hr style="border: 0; border-top: 1px solid #eeeeee; margin-top: 20px; margin-bottom: 20px;" />
        <p style="color: #999999; font-size: 12px; text-align: center;">Đây là email tự động từ hệ thống OmniGym. Vui lòng không phản hồi lại email này.</p>
      </div>
    `;
    return this.sendMail(to, subject, html);
  }

  async sendForgotPasswordMail(to: string, otp: string): Promise<boolean> {
    const subject = 'OmniGym - Mã xác thực OTP đặt lại mật khẩu';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #4A90E2; margin: 0;">OmniGym</h2>
          <p style="color: #777777; font-size: 14px; margin: 5px 0 0 0;">Hệ thống quản lý phòng tập Gym</p>
        </div>
        <hr style="border: 0; border-top: 1px solid #eeeeee; margin-bottom: 20px;" />
        <p>Xin chào,</p>
        <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản <strong>OmniGym</strong> của bạn. Vui lòng sử dụng mã xác thực OTP dưới đây để tiến hành đặt lại mật khẩu:</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #E74C3C; background-color: #fdf2f2; padding: 10px 20px; border-radius: 5px; border: 1px dashed #E74C3C;">
            ${otp}
          </span>
        </div>
        <p style="color: #ff3b30; font-size: 13px;"><strong>Lưu ý:</strong> Mã OTP này có hiệu lực trong vòng <strong>5 phút</strong>. Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này hoặc đổi mật khẩu để đảm bảo an toàn.</p>
        <hr style="border: 0; border-top: 1px solid #eeeeee; margin-top: 20px; margin-bottom: 20px;" />
        <p style="color: #999999; font-size: 12px; text-align: center;">Đây là email tự động từ hệ thống OmniGym. Vui lòng không phản hồi lại email này.</p>
      </div>
    `;
    return this.sendMail(to, subject, html);
  }

  async sendTrainerApplicationConfirmationMail(
    to: string,
    fullName: string,
  ): Promise<boolean> {
    const subject =
      'OmniGym - Xác nhận tiếp nhận hồ sơ đăng ký Huấn luyện viên';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #4A90E2; margin: 0; font-size: 26px;">OmniGym</h2>
          <p style="color: #777777; font-size: 14px; margin: 6px 0 0 0;">Hệ thống Quản lý Phòng tập & Đào tạo Thể hình</p>
        </div>
        <hr style="border: 0; border-top: 1px solid #eeeeee; margin-bottom: 24px;" />
        <p style="font-size: 16px; color: #333333;">Kính gửi <strong>${fullName}</strong>,</p>
        <p style="font-size: 15px; color: #555555; line-height: 1.6;">
          Cảm ơn bạn đã quan tâm và gửi hồ sơ đăng ký gia nhập đội ngũ <strong>Huấn luyện viên Cá nhân (Personal Trainer)</strong> tại hệ thống <strong>OmniGym</strong>.
        </p>
        <div style="background-color: #f0f7ff; border-left: 4px solid #4A90E2; padding: 16px; border-radius: 6px; margin: 24px 0;">
          <h4 style="margin: 0 0 8px 0; color: #1a56db; font-size: 15px;">📋 Trạng thái hồ sơ của bạn:</h4>
          <p style="margin: 0; font-size: 14px; color: #374151;">
            • <strong>Trạng thái:</strong> <span style="background-color: #fef3c7; color: #92400e; padding: 3px 8px; border-radius: 4px; font-weight: bold;">Chờ xét duyệt (PENDING)</span><br/>
            • <strong>Thời gian phản hồi dự kiến:</strong> 3 - 5 ngày làm việc.
          </p>
        </div>
        <p style="font-size: 14px; color: #555555; line-height: 1.6;">
          Ban Quản lý phòng tập đang tiến hành kiểm tra thông tin chuyên môn cùng các bằng cấp, chứng chỉ thể hình đính kèm của bạn. Khi hồ sơ được phê duyệt, hệ thống sẽ tự động kích hoạt tài khoản HLV và gửi hướng dẫn đăng nhập chi tiết qua email này.
        </p>
        <p style="font-size: 14px; color: #555555; line-height: 1.6;">
          Nếu bạn có bất kỳ câu hỏi nào trong thời gian chờ đợi, vui lòng liên hệ hotline chăm sóc đối tác của OmniGym để được hỗ trợ kịp thời.
        </p>
        <hr style="border: 0; border-top: 1px solid #eeeeee; margin-top: 24px; margin-bottom: 20px;" />
        <p style="color: #999999; font-size: 12px; text-align: center; margin: 0;">
          Đây là email tự động từ hệ thống OmniGym. Vui lòng không phản hồi trực tiếp vào địa chỉ này.
        </p>
      </div>
    `;
    return this.sendMail(to, subject, html);
  }
}

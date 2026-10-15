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

  async sendStaffAccountCreatedMail(
    to: string,
    fullName: string,
    staffCode: string,
    rawPassword: string,
  ): Promise<boolean> {
    const subject = 'OmniGym - Thông tin tài khoản nhân viên công vụ';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #10b981; margin: 0; font-size: 24px;">OmniGym Management</h2>
          <p style="color: #64748b; font-size: 14px; margin: 6px 0 0 0;">Chào mừng bạn gia nhập đội ngũ nhân sự OmniGym</p>
        </div>
        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-bottom: 20px;" />

        <p style="color: #334155; font-size: 15px;">Xin chào <strong>${fullName}</strong>,</p>
        <p style="color: #334155; font-size: 14px; line-height: 1.6;">
          Tài khoản công tác lễ tân / nhân sự của bạn đã được Quản trị viên khởi tạo thành công trên hệ thống OmniGym. Dưới đây là thông tin đăng nhập dành cho bạn:
        </p>

        <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; width: 140px;">Mã nhân viên:</td>
              <td style="padding: 6px 0; color: #0f172a; font-family: monospace; font-weight: bold;">${staffCode}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Tài khoản đăng nhập:</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${to}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Mật khẩu khởi tạo:</td>
              <td style="padding: 6px 0; color: #10b981; font-family: monospace; font-size: 16px; font-weight: bold;">${rawPassword}</td>
            </tr>
          </table>
        </div>

        <p style="color: #e11d48; font-size: 13px; line-height: 1.5;">
          <strong>Lưu ý bảo mật:</strong> Đây là mật khẩu ngẫu nhiên được cấp tự động. Vui lòng đăng nhập và tiến hành đổi mật khẩu mới trong lần đầu tiên sử dụng để đảm bảo an toàn thông tin.
        </p>

        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 24px; margin-bottom: 16px;" />
        <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">
          Đây là email tự động được gửi từ hệ thống OmniGym. Vui lòng không trả lời thư này.
        </p>
      </div>
    `;
    return this.sendMail(to, subject, html);
  }

  async sendStaffPasswordResetMail(
    to: string,
    fullName: string,
    staffCode: string,
    rawPassword: string,
  ): Promise<boolean> {
    const subject = 'OmniGym - Cấp lại mật khẩu tài khoản nhân viên';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #10b981; margin: 0; font-size: 24px;">OmniGym Management</h2>
          <p style="color: #64748b; font-size: 14px; margin: 6px 0 0 0;">Thông báo cấp lại mật khẩu đăng nhập hệ thống</p>
        </div>
        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-bottom: 20px;" />

        <p style="color: #334155; font-size: 15px;">Xin chào <strong>${fullName}</strong>,</p>
        <p style="color: #334155; font-size: 14px; line-height: 1.6;">
          Quản trị viên đã thực hiện cấp lại mật khẩu đăng nhập cho tài khoản nhân sự của bạn. Dưới đây là thông tin mật khẩu mới được tạo tự động:
        </p>

        <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; width: 140px;">Mã nhân viên:</td>
              <td style="padding: 6px 0; color: #0f172a; font-family: monospace; font-weight: bold;">${staffCode}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Tài khoản đăng nhập:</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${to}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Mật khẩu mới:</td>
              <td style="padding: 6px 0; color: #10b981; font-family: monospace; font-size: 16px; font-weight: bold;">${rawPassword}</td>
            </tr>
          </table>
        </div>

        <p style="color: #e11d48; font-size: 13px; line-height: 1.5;">
          <strong>Lưu ý bảo mật:</strong> Mật khẩu này được sinh ngẫu nhiên an toàn. Vui lòng đăng nhập và chủ động đổi lại mật khẩu mới để đảm bảo tính riêng tư cho tài khoản của bạn.
        </p>

        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 24px; margin-bottom: 16px;" />
        <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">
          Đây là email tự động được gửi từ hệ thống OmniGym. Vui lòng không trả lời thư này.
        </p>
      </div>
    `;
    return this.sendMail(to, subject, html);
  }

  async sendManagerAccountCreatedMail(
    to: string,
    fullName: string,
    managerCode: string,
    rawPassword: string,
  ): Promise<boolean> {
    const subject = 'OmniGym - Thông tin tài khoản Quản lý điều hành (Manager)';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #10b981; margin: 0; font-size: 24px;">OmniGym Management</h2>
          <p style="color: #64748b; font-size: 14px; margin: 6px 0 0 0;">Chào mừng bạn gia nhập Ban Quản lý điều hành OmniGym</p>
        </div>
        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-bottom: 20px;" />

        <p style="color: #334155; font-size: 15px;">Xin chào <strong>${fullName}</strong>,</p>
        <p style="color: #334155; font-size: 14px; line-height: 1.6;">
          Tài khoản quản lý điều hành cơ sở phòng tập của bạn đã được Quản trị viên hệ thống (Admin) khởi tạo thành công. Bạn đã được cấp đầy đủ các quyền hạn quản lý nhân sự, thiết bị và vận hành. Dưới đây là thông tin đăng nhập:
        </p>

        <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; width: 140px;">Mã quản lý:</td>
              <td style="padding: 6px 0; color: #0f172a; font-family: monospace; font-weight: bold;">${managerCode}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Tài khoản đăng nhập:</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${to}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Mật khẩu tạm thời:</td>
              <td style="padding: 6px 0; color: #10b981; font-family: monospace; font-size: 16px; font-weight: bold;">${rawPassword}</td>
            </tr>
          </table>
        </div>

        <p style="color: #e11d48; font-size: 13px; line-height: 1.5;">
          <strong>Lưu ý bảo mật:</strong> Mật khẩu tạm được sinh ngẫu nhiên an toàn. Vui lòng đăng nhập và đổi mật khẩu mới trong lần đầu tiên sử dụng để kích hoạt và bảo vệ tài khoản.
        </p>

        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 24px; margin-bottom: 16px;" />
        <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">
          Đây là email tự động được gửi từ hệ thống OmniGym. Vui lòng không trả lời thư này.
        </p>
      </div>
    `;
    return this.sendMail(to, subject, html);
  }

  async sendManagerPasswordResetMail(
    to: string,
    fullName: string,
    managerCode: string,
    rawPassword: string,
  ): Promise<boolean> {
    const subject =
      'OmniGym - Cấp lại mật khẩu tài khoản Quản lý điều hành (Manager)';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #10b981; margin: 0; font-size: 24px;">OmniGym Management</h2>
          <p style="color: #64748b; font-size: 14px; margin: 6px 0 0 0;">Thông báo cấp lại mật khẩu đăng nhập hệ thống</p>
        </div>
        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-bottom: 20px;" />

        <p style="color: #334155; font-size: 15px;">Xin chào <strong>${fullName}</strong>,</p>
        <p style="color: #334155; font-size: 14px; line-height: 1.6;">
          Quản trị viên hệ thống (Admin) đã thực hiện cấp lại mật khẩu đăng nhập cho tài khoản Quản lý của bạn. Dưới đây là thông tin mật khẩu mới được tạo tự động:
        </p>

        <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; width: 140px;">Mã quản lý:</td>
              <td style="padding: 6px 0; color: #0f172a; font-family: monospace; font-weight: bold;">${managerCode}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Tài khoản đăng nhập:</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${to}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Mật khẩu mới:</td>
              <td style="padding: 6px 0; color: #10b981; font-family: monospace; font-size: 16px; font-weight: bold;">${rawPassword}</td>
            </tr>
          </table>
        </div>

        <p style="color: #e11d48; font-size: 13px; line-height: 1.5;">
          <strong>Lưu ý bảo mật:</strong> Mật khẩu mới được sinh ngẫu nhiên an toàn. Vui lòng đăng nhập và chủ động đổi lại mật khẩu mới để đảm bảo tính riêng tư cho tài khoản của bạn.
        </p>

        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 24px; margin-bottom: 16px;" />
        <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">
          Đây là email tự động được gửi từ hệ thống OmniGym. Vui lòng không trả lời thư này.
        </p>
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

  async sendTrainerApprovalMail(
    to: string,
    fullName: string,
  ): Promise<boolean> {
    const subject =
      'OmniGym - Chúc mừng! Hồ sơ Huấn luyện viên đã được phê duyệt';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #10B981; margin: 0; font-size: 26px;">OmniGym</h2>
          <p style="color: #777777; font-size: 14px; margin: 6px 0 0 0;">Hệ thống Quản lý Phòng tập & Đào tạo Thể hình</p>
        </div>
        <hr style="border: 0; border-top: 1px solid #eeeeee; margin-bottom: 24px;" />
        <p style="font-size: 16px; color: #333333;">Kính gửi <strong>${fullName}</strong>,</p>
        <p style="font-size: 15px; color: #555555; line-height: 1.6;">
          Chúc mừng bạn! Hồ sơ đăng ký gia nhập đội ngũ <strong>Huấn luyện viên Cá nhân (Personal Trainer)</strong> của bạn tại <strong>OmniGym</strong> đã được Ban Quản lý <strong>chính thức phê duyệt</strong>.
        </p>
        <div style="background-color: #ecfdf5; border-left: 4px solid #10B981; padding: 16px; border-radius: 6px; margin: 24px 0;">
          <h4 style="margin: 0 0 8px 0; color: #065f46; font-size: 15px;">🎉 Tài khoản Huấn luyện viên đã được kích hoạt:</h4>
          <p style="margin: 0; font-size: 14px; color: #047857;">
            • <strong>Trạng thái:</strong> <span style="background-color: #d1fae5; color: #065f46; padding: 3px 8px; border-radius: 4px; font-weight: bold;">ĐÃ DUYỆT (APPROVED)</span><br/>
            • <strong>Tài khoản:</strong> Đã được kích hoạt, sẵn sàng hoạt động.<br/>
            • <strong>Chứng chỉ:</strong> Các chứng chỉ chuyên môn của bạn đã được kiểm duyệt và xác thực.
          </p>
        </div>
        <p style="font-size: 14px; color: #555555; line-height: 1.6;">
          Bây giờ bạn có thể đăng nhập vào hệ thống OmniGym bằng tài khoản đã đăng ký để bắt đầu tiếp nhận học viên và quản lý lịch huấn luyện.
        </p>
        <hr style="border: 0; border-top: 1px solid #eeeeee; margin-top: 24px; margin-bottom: 20px;" />
        <p style="color: #999999; font-size: 12px; text-align: center; margin: 0;">
          Đây là email tự động từ hệ thống OmniGym. Vui lòng không phản hồi trực tiếp vào địa chỉ này.
        </p>
      </div>
    `;
    return this.sendMail(to, subject, html);
  }

  async sendTrainerRejectionMail(
    to: string,
    fullName: string,
    reason?: string,
  ): Promise<boolean> {
    const subject = 'OmniGym - Thông báo về hồ sơ đăng ký Huấn luyện viên';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #EF4444; margin: 0; font-size: 26px;">OmniGym</h2>
          <p style="color: #777777; font-size: 14px; margin: 6px 0 0 0;">Hệ thống Quản lý Phòng tập & Đào tạo Thể hình</p>
        </div>
        <hr style="border: 0; border-top: 1px solid #eeeeee; margin-bottom: 24px;" />
        <p style="font-size: 16px; color: #333333;">Kính gửi <strong>${fullName}</strong>,</p>
        <p style="font-size: 15px; color: #555555; line-height: 1.6;">
          Cảm ơn bạn đã quan tâm và nộp hồ sơ đăng ký gia nhập đội ngũ Huấn luyện viên tại <strong>OmniGym</strong>.
        </p>
        <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 16px; border-radius: 6px; margin: 24px 0;">
          <h4 style="margin: 0 0 8px 0; color: #991b1b; font-size: 15px;">Kết quả thẩm định hồ sơ:</h4>
          <p style="margin: 0; font-size: 14px; color: #b91c1c;">
            • <strong>Trạng thái:</strong> <span style="background-color: #fee2e2; color: #991b1b; padding: 3px 8px; border-radius: 4px; font-weight: bold;">TỪ CHỐI (REJECTED)</span><br/>
            ${reason ? `• <strong>Lý do:</strong> ${reason}` : '• <strong>Lý do:</strong> Hồ sơ chưa đáp ứng đầy đủ tiêu chuẩn chuyên môn hiện hành của hệ thống.'}
          </p>
        </div>
        <p style="font-size: 14px; color: #555555; line-height: 1.6;">
          Bạn có thể đăng nhập để cập nhật lại thông tin cá nhân, bổ sung hình ảnh CCCD hoặc chứng chỉ hợp lệ và gửi lại yêu cầu xét duyệt.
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

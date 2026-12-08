import BaseEmail from "./_base-email";

type Input = { email: string; organizationName: string; inviteUrl: string; teamId: number };

export default class TenantInvitationEmail extends BaseEmail {
  private input: Input;
  constructor(input: Input) {
    super();
    this.name = "TENANT_STAFF_INVITATION";
    this.input = input;
    (this as unknown as { calendarEvent: { organizationId: number } }).calendarEvent = { organizationId: input.teamId };
  }
  protected async getNodeMailerPayload(): Promise<Record<string, unknown>> {
    const { email, organizationName, inviteUrl } = this.input;
    return {
      to: email,
      subject: `Invitation to join ${organizationName} on Kalo`,
      text: `You have been invited to join ${organizationName} on Kalo. Accept the invitation within 7 days: ${inviteUrl}`,
      html: `<p>You have been invited to join <strong>${organizationName.replace(/[&<>"']/g, "")}</strong> on Kalo.</p><p><a href="${inviteUrl}">Accept invitation</a></p><p>This invitation expires in 7 days. If you were not expecting it, you can ignore this email.</p>`,
    };
  }
}

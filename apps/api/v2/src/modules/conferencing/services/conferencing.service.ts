import { ConferencingRepository } from "@/modules/conferencing/repositories/conferencing.repository";
import { GoogleMeetService } from "@/modules/conferencing/services/google-meet.service";
import { UserWithProfile } from "@/modules/users/users.repository";
import { UsersRepository } from "@/modules/users/users.repository";
import { BadRequestException, InternalServerErrorException, Injectable } from "@nestjs/common";

import { CAL_VIDEO, GOOGLE_MEET } from "@kalo/platform-constants";
import { userMetadata } from "@kalo/platform-libraries";
import { handleDeleteCredential } from "@kalo/platform-libraries/app-store";

@Injectable()
export class ConferencingService {
  constructor(
    private readonly conferencingRepository: ConferencingRepository,
    private readonly usersRepository: UsersRepository,
    private readonly googleMeetService: GoogleMeetService
  ) {}

  async getConferencingApps(userId: number) {
    return this.conferencingRepository.findConferencingApps(userId);
  }

  async connectUserNonOauthApp(app: string, userId: number) {
    if (app !== GOOGLE_MEET) {
      throw new BadRequestException("Only calendar-native Google Meet is supported.");
    }
    return this.googleMeetService.connectGoogleMeetToUser(userId);
  }

  async getUserDefaultConferencingApp(userId: number) {
    const user = await this.usersRepository.findById(userId);
    return userMetadata.parse(user?.metadata)?.defaultConferencingApp;
  }

  async checkAppIsValidAndConnected(user: UserWithProfile, appSlug: string) {
    if (appSlug !== GOOGLE_MEET) {
      throw new BadRequestException("Only calendar-native Google Meet is supported.");
    }
    const credential = await this.conferencingRepository.findGoogleMeet(user.id);
    if (!credential || credential.invalid) {
      throw new BadRequestException(`${appSlug} not connected.`);
    }
    return credential;
  }

  async disconnectConferencingApp(user: UserWithProfile, app: string) {
    const credential = await this.checkAppIsValidAndConnected(user, app);
    return handleDeleteCredential({
      userId: user.id,
      userMetadata: user.metadata,
      credentialId: credential.id,
    });
  }

  async setDefaultConferencingApp(user: UserWithProfile, app: string) {
    if (app !== CAL_VIDEO) {
      await this.checkAppIsValidAndConnected(user, app);
    }
    const updatedUser = await this.usersRepository.setDefaultConferencingApp(user.id, app);
    const metadata = updatedUser.metadata as { defaultConferencingApp?: { appSlug?: string } };
    if (metadata?.defaultConferencingApp?.appSlug !== app) {
      throw new InternalServerErrorException(`Could not set ${app} as default conferencing app`);
    }
    return true;
  }
}

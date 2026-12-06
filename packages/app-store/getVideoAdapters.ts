import { VideoApiAdapterMap } from "@kalo/app-store/video.adapters.generated";
import logger from "@kalo/lib/logger";
import { getPiiFreeCredential } from "@kalo/lib/piiFreeData";
import { safeStringify } from "@kalo/lib/safeStringify";
import type { CredentialPayload } from "@kalo/types/Credential";
import type { VideoApiAdapter, VideoApiAdapterFactory } from "@kalo/types/VideoApiAdapter";

const log = logger.getSubLogger({ prefix: ["[app-store] getVideoAdapters"] });

// factory
export const getVideoAdapters = async (withCredentials: CredentialPayload[]): Promise<VideoApiAdapter[]> => {
  const videoAdapters: VideoApiAdapter[] = [];

  for (const cred of withCredentials) {
    const appName = cred.type.split("_").join(""); // Transform `zoom_video` to `zoomvideo`;
    log.silly("Getting video adapter for", safeStringify({ appName, cred: getPiiFreeCredential(cred) }));

    const adapterMap = VideoApiAdapterMap as unknown as Record<string, Promise<{ default?: VideoApiAdapterFactory }>>;
    let videoAdapterImport = adapterMap[appName];

    // fallback: transforms zoom_video to zoom
    if (!videoAdapterImport) {
      const appTypeVariant = cred.type.substring(0, cred.type.lastIndexOf("_"));
      log.silly(`Adapter not found for ${appName}, trying fallback ${appTypeVariant}`);

      videoAdapterImport = adapterMap[appTypeVariant];
    }

    if (!videoAdapterImport) {
      log.error(`Couldn't get adapter for ${appName}`);
      continue;
    }

    const videoAdapterModule = await videoAdapterImport;
    const makeVideoApiAdapter = videoAdapterModule.default;

    if (makeVideoApiAdapter) {
      const videoAdapter = makeVideoApiAdapter(cred);
      videoAdapters.push(videoAdapter);
    } else {
      log.error(`App ${appName} doesn't have a default VideoApiAdapter export`);
    }
  }

  return videoAdapters;
};

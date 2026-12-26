import { AnnouncementBadge } from "~/components/announcement-badge";
import { RELEASE_TAG } from "~/lib/config/release";

/**
 * Hero announcement chip linking to the blog post for the current release:
 * the 1.0 post on stable, the RC post during RC. Other channels show nothing.
 */
export function ReleaseChannelBadge() {
	if (RELEASE_TAG === "") {
		return (
			<AnnouncementBadge href="/blog/arkenv-v1">
				ArkEnv 1.0 is here
			</AnnouncementBadge>
		);
	}

	if (RELEASE_TAG === "rc") {
		return (
			<AnnouncementBadge href="/blog/arkenv-v1-rc">
				v1 RC is here
			</AnnouncementBadge>
		);
	}

	return null;
}

import { AnnouncementBadge } from "~/components/announcement-badge";
import { RELEASE_TAG } from "~/lib/config/release";

/**
 * Hero announcement chip linking to the latest big news. Prerelease
 * channels show nothing. See "Homepage announcement" in
 * `apps/www/AGENTS.md` for when to change it.
 */
export function ReleaseChannelBadge() {
	if (RELEASE_TAG === "") {
		return (
			<AnnouncementBadge href="/blog/arkenv-v1-1">
				ArkEnv 1.1 is here
			</AnnouncementBadge>
		);
	}

	return null;
}

import { AnnouncementBadge } from "~/components/announcement-badge";
import { RELEASE_TAG } from "~/lib/config/release";

/**
 * Hero announcement chip linking to the blog post for the current
 * stable release. Prerelease channels show nothing.
 */
export function ReleaseChannelBadge() {
	if (RELEASE_TAG === "") {
		return (
			<AnnouncementBadge href="/blog/arkenv-v1">
				ArkEnv 1.0 is here
			</AnnouncementBadge>
		);
	}

	return null;
}

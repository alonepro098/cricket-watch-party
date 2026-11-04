import { prisma } from "./prisma";

export interface CricketMatch {
  id: string;
  title: string;
  teams: string;
  tournament: string;
  venue: string;
  startTime: string;
  status: "LIVE" | "UPCOMING" | "COMPLETED";
  suggestedStreamUrl: string;
  suggestedStreamType: "EMBED" | "HLS" | "MP4" | "YOUTUBE";
}

// Stored in database under SystemSetting or environment
export async function getCricketApiKey(): Promise<string> {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "CRICKET_API_KEY" },
    });
    return setting?.value || process.env.CRICKET_MATCH_API_KEY || "";
  } catch {
    return process.env.CRICKET_MATCH_API_KEY || "";
  }
}

export async function setCricketApiKey(key: string): Promise<void> {
  try {
    await prisma.systemSetting.upsert({
      where: { key: "CRICKET_API_KEY" },
      update: { value: key },
      create: { key: "CRICKET_API_KEY", value: key },
    });
  } catch (error) {
    console.error("Failed to save cricket API key to DB:", error);
  }
}

// Fetch upcoming & live matches (uses API key securely if external provider used, otherwise provides curated high-profile cricket matches)
export async function fetchCricketMatches(): Promise<CricketMatch[]> {
  const apiKey = await getCricketApiKey();

  // Curated cricket fixtures with stream embeds/test streams for immediate previewing
  const curatedFixtures: CricketMatch[] = [
    {
      id: "match-ind-aus-wrc",
      title: "Border-Gavaskar Trophy - 1st Test: India vs Australia",
      teams: "India vs Australia",
      tournament: "ICC World Test Championship",
      venue: "Optus Stadium, Perth",
      startTime: new Date(Date.now() + 1000 * 60 * 30).toISOString(),
      status: "LIVE",
      suggestedStreamUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
      suggestedStreamType: "MP4",
    },
    {
      id: "match-eng-pak-t20",
      title: "T20 Super Clash: England vs Pakistan",
      teams: "England vs Pakistan",
      tournament: "International T20 Series",
      venue: "Lord's, London",
      startTime: new Date(Date.now() + 1000 * 60 * 180).toISOString(),
      status: "UPCOMING",
      suggestedStreamUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      suggestedStreamType: "HLS",
    },
    {
      id: "match-ipl-csk-mi",
      title: "El Clásico of Cricket: Chennai Super Kings vs Mumbai Indians",
      teams: "CSK vs MI",
      tournament: "Indian Premier League",
      venue: "Wankhede Stadium, Mumbai",
      startTime: new Date(Date.now() + 1000 * 60 * 360).toISOString(),
      status: "UPCOMING",
      suggestedStreamUrl: "https://www.youtube.com/embed/jfKfPfyJRdk?autoplay=1&mute=1",
      suggestedStreamType: "YOUTUBE",
    },
    {
      id: "match-sa-nz-odi",
      title: "ICC Champions Trophy Preview: South Africa vs New Zealand",
      teams: "South Africa vs New Zealand",
      tournament: "One Day International",
      venue: "The Wanderers, Johannesburg",
      startTime: new Date(Date.now() + 1000 * 60 * 600).toISOString(),
      status: "UPCOMING",
      suggestedStreamUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
      suggestedStreamType: "MP4",
    },
  ];

  return curatedFixtures;
}


/**
 * Touch Grass Builders, Edition 2: the day this app was built.
 *
 * Every caption describes what is visible in the picture or the clip, and
 * nothing else. People are described by what they are doing, never by name.
 * No two entries show the same moment twice.
 *
 * The web copies are in public/event, the untouched originals in
 * docs/event/photos, and the full-length clips in docs/event/video.
 */
import { REPO } from "./buildInfo";

export const EVENT = {
  name: "Touch Grass Builders · Edition 2",
  date: "Saturday 12 December 2026",
  place: "Kamala Nehru Park, Pune",
  hours: "4 pm to 7 pm",
  /** From the event's published times. */
  beats: [
    { when: "4.00 pm", title: "Start", text: "The park in daylight. Bags on the grass, the first circles forming." },
    { when: "Afternoon", title: "Build", text: "Plans in a notebook, code on a screen, and the light going." },
    { when: "5.30 pm", title: "Demos", text: "Screens held up in the dark: an app on a laptop, a phone held up high." },
    { when: "7.00 pm", title: "Finish", text: "The pot arch, the planter, and the whole crowd in one frame." },
  ],
};

export type Shape = "wide" | "tall";

export interface EventPhoto {
  slug: string;
  title: string;
  text: string;
  /** Size of the web copy, so the frame reserves the right space before it loads. */
  width: number;
  height: number;
  shape: Shape;
  /** True when this moment only exists as a small picture. */
  small?: boolean;
}

/** In the order the day went. The opener below is the twelfth of these. */
export const EVENT_PHOTOS: EventPhoto[] = [
  {
    slug: "bench-in-daylight",
    title: "First on the bench",
    text: "Still daylight. Four builders on a green park bench before anything is opened: a helmet on the seat, a bag with red stripes, and a peace sign already up.",
    width: 1600,
    height: 900,
    shape: "wide",
  },
  {
    slug: "meeting-on-the-lawn",
    title: "Meeting on the lawn",
    text: "A second group on the grass: one in an Argentina shirt and cap, headphones round a neck, and a thumb already up.",
    width: 1600,
    height: 900,
    shape: "wide",
  },
  {
    slug: "building-on-the-grass",
    title: "Building on the grass",
    text: "Seen from above: two laptops on the grass, a phone in one hand, a cap pulled low over the screen, and a box of food open at the corner. Nobody booked a room.",
    width: 900,
    height: 1600,
    shape: "tall",
  },
  {
    slug: "the-park-at-dusk",
    title: "The light goes",
    text: "Palms against a sky gone lavender. No screens in this one. It exists only as a small picture.",
    width: 720,
    height: 1280,
    shape: "tall",
    small: true,
  },
  {
    slug: "plan-and-laptop",
    title: "The plan, on paper",
    text: "A chat window on the laptop setting an app out module by module, and a diary open in front of it with the day's notes in pen. This one exists only as a small picture.",
    width: 1280,
    height: 720,
    shape: "wide",
    small: true,
  },
  {
    slug: "an-app-on-a-laptop",
    title: "An app, held up",
    text: "Three builders and one laptop, held up between them: an assignment form open on the screen, its \u201cGet feedback\u201d button, and a hand pointing at it.",
    width: 1600,
    height: 900,
    shape: "wide",
  },
  {
    slug: "one-prompt-a-whole-trip",
    title: "One prompt. A whole trip, booked.",
    text: "Two builders and a laptop between them. On the screen, a travel app and its headline. A thumbs-up from the man beside it.",
    width: 1600,
    height: 900,
    shape: "wide",
  },
  {
    slug: "three-phones",
    title: "Three phones",
    text: "After dark. Three builders, arms around each other, each holding up a phone with its screen lit.",
    width: 1600,
    height: 900,
    shape: "wide",
  },
  {
    slug: "phone-up-high",
    title: "It works",
    text: "Two of them, a minute later: a phone held up high, a grin to match, and a second screen showing an app.",
    width: 900,
    height: 1600,
    shape: "tall",
  },
  {
    slug: "under-the-pot-arch",
    title: "Three under the pot arch",
    text: "Three builders in front of an arch of stacked terracotta pots, its lamp on top. This one exists only as a small picture.",
    width: 644,
    height: 1144,
    shape: "tall",
    small: true,
  },
  {
    slug: "six-by-the-planter",
    title: "Six by the planter",
    text: "Six builders by the stone planter, arms on shoulders and thumbs up, bags on the ledge behind. It exists only as a small picture.",
    width: 1144,
    height: 644,
    shape: "wide",
    small: true,
  },
  {
    slug: "everyone-together",
    title: "Everyone together",
    text: "The biggest group of the day in one frame, on the tiled path, under a park lamp and a phone torch.",
    width: 1600,
    height: 900,
    shape: "wide",
  },
  {
    slug: "close-together",
    title: "Close in",
    text: "Eleven builders, as close as one lens allows: thumbs up, peace signs, and the man holding the camera grinning hardest.",
    width: 1600,
    height: 900,
    shape: "wide",
  },
  {
    slug: "eleven-under-the-trees",
    title: "The last picture",
    text: "Under the trees by the planter, a step back, with a helmet left on the wall and the park benches behind.",
    width: 1600,
    height: 1200,
    shape: "wide",
  },
];

export interface EventClip {
  slug: string;
  title: string;
  text: string;
  /** Running time, as shown on the card. */
  length: string;
  /** Set when the clip is a cut of a longer recording. */
  cut?: string;
  /** Plays on this page. The others open in the repository. */
  inline?: boolean;
}

/** In the order the day went. Six of these play on the page; all fifteen play in the repository. */
export const EVENT_CLIPS: EventClip[] = [
  {
    slug: "walking-in",
    title: "Walking in",
    text: "A selfie on the way across the park, a turn to a friend already on the grass, then the first circles.",
    length: "0:09",
  },
  {
    slug: "circles-on-the-grass",
    title: "Circles on the grass",
    text: "A slow pan across builders sitting in small groups, laptops open, while it is still light.",
    length: "0:23",
    inline: true,
  },
  {
    slug: "before-dark",
    title: "Before dark",
    text: "The sharpest clip of the day: a circle of builders on the grass in the last of the light, phones out, a cap reading California at the edge of the frame.",
    length: "0:08",
  },
  {
    slug: "code-on-the-grass",
    title: "Code on the grass",
    text: "A laptop with code on its screen, a turn round the circle, and hands still typing in the last of the light.",
    length: "0:15",
    inline: true,
  },
  {
    slug: "an-app-takes-shape",
    title: "An app takes shape",
    text: "A laptop screen close up, a build chat open on it, then a turn to the builders talking behind it.",
    length: "0:10",
  },
  {
    slug: "the-plan",
    title: "The plan",
    text: "A screen recording of a build plan being written, one numbered step at a time. Then the park, after dark.",
    length: "0:19",
  },
  {
    slug: "in-the-editor",
    title: "In the editor",
    text: "A screen recording of the editor and its panels, doing their work.",
    length: "0:25",
  },
  {
    slug: "the-agent-at-work",
    title: "The agent at work",
    text: "A coding agent's chat window on a monitor: a to-do list ticked off from P0 to P5, and a production build that passed.",
    length: "0:05",
    inline: true,
  },
  {
    slug: "a-build-on-screen",
    title: "A build on screen",
    text: "A laptop screen in the dark, and a project on it called LibCoop: a marketplace of local AI services, from its listings to a usage dashboard.",
    length: "1:21",
    inline: true,
  },
  {
    slug: "demo-in-the-dark",
    title: "A demo in the dark",
    text: "Two builders and a laptop in the dark, a swing round the field, and back to the screen.",
    length: "0:25",
    inline: true,
  },
  {
    slug: "the-crowd-at-night",
    title: "The crowd at night",
    text: "A turn round the field after dark, screens glowing in little clusters, ending on how the afternoon looked.",
    length: "0:11",
  },
  {
    slug: "demo-on-a-phone",
    title: "Demo on a phone",
    text: "What was built, held up in one hand, close to the lens.",
    length: "0:45",
    cut: "A 45-second cut of a demo that ran 2 minutes 43.",
    inline: true,
  },
  {
    slug: "demo-under-the-trees",
    title: "Demo under the trees",
    text: "Two presenters, two laptops and a site in red and yellow.",
    length: "0:40",
    cut: "A 40-second cut of a demo that ran 1 minute 50.",
  },
  {
    slug: "demo-the-playbook",
    title: "The playbook demo",
    text: "A laptop, held up and talked through, with builders gathered round.",
    length: "0:43",
    cut: "Two moments from a demo that ran 3 minutes 3.",
  },
  {
    slug: "the-long-demo",
    title: "The long demo",
    text: "From the presenters at the laptop to the faces watching them.",
    length: "1:00",
    cut: "A one-minute cut of a demo that ran 5 minutes 52.",
  },
];

/** The photograph that opens the story on the page. It is not repeated in the gallery. */
export const EVENT_OPENER = EVENT_PHOTOS.find((photo) => photo.slug === "everyone-together") ?? EVENT_PHOTOS[0];
export const EVENT_GALLERY = EVENT_PHOTOS.filter((photo) => photo !== EVENT_OPENER);

export const EVENT_TOTALS = { photos: EVENT_PHOTOS.length, clips: EVENT_CLIPS.length, sourcePhotos: 39, sourceClips: 19 };

/** A photograph on this site, its small blurred stand-in, and the untouched original in the repository. */
export function photoUrl(slug: string): string {
  return `/event/photos/${slug}.jpg`;
}
export function thumbUrl(slug: string): string {
  return `/event/photos/${slug}-t.jpg`;
}
export function originalUrl(slug: string): string {
  return `${REPO.url}/blob/main/docs/event/photos/${slug}.jpg`;
}

/** Where a clip plays on GitHub, and where a still of it can be shown. */
export function clipUrl(slug: string): string {
  return `${REPO.url}/blob/main/docs/event/video/${slug}.mp4`;
}
export function posterUrl(slug: string): string {
  return `/event/posters/${slug}.jpg`;
}
export function previewUrl(slug: string): string {
  return `/event/video/${slug}.mp4`;
}

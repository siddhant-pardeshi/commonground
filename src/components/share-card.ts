/** Draws the CivicSignal share card as a PNG in the browser. No network, no library beyond the QR code. */
import qrcode from "qrcode-generator";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1440;

const CREAM = "#faf5ea";
const INK = "#1e2a23";
const SOFT = "#4f5c54";
const FOREST = "#1f5138";
const CLAY = "#ae421b";
const SUNKEN = "#f3ecdd";
const LINE = "#e4dac8";

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

function wrap(context: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:]?$/, "")}…`;
  }
  return lines;
}

function rounded(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number, fill: string) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
}

export interface ShareCardData {
  category: string;
  priority: string;
  title: string;
  where: string;
  noticed: string;
  action: string;
  status: string;
}

/** Renders the card and returns it as a PNG file, or null if the browser cannot draw it. */
export async function renderShareCard(data: ShareCardData): Promise<File | null> {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) return null;

    context.fillStyle = CREAM;
    context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    rounded(context, 72, 64, 72, 72, 20, FOREST);
    rounded(context, 108, 64, 72, 72, 20, CLAY);

    const left = 72;
    const width = CARD_WIDTH - left * 2;

    context.fillStyle = FOREST;
    context.font = `600 40px ${SANS}`;
    context.fillText("CommonGround", 204, 112);
    context.fillStyle = SOFT;
    context.font = `500 30px ${SANS}`;
    context.fillText("Community report · not an official complaint", left, 196);

    context.fillStyle = CLAY;
    context.font = `600 32px ${SANS}`;
    context.fillText(data.category.toUpperCase(), left, 286);

    context.fillStyle = INK;
    context.font = `400 84px ${SERIF}`;
    let y = 380;
    for (const line of wrap(context, data.title, width, 3)) {
      context.fillText(line, left, y);
      y += 96;
    }

    y += 28;
    context.strokeStyle = LINE;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(left + width, y);
    context.stroke();
    y += 70;

    const rows: [string, string][] = [
      ["Community priority", data.priority],
      ["Where", data.where],
      ["Noticed", data.noticed],
      ["Status", data.status],
    ];
    for (const [key, value] of rows) {
      context.fillStyle = SOFT;
      context.font = `500 30px ${SANS}`;
      context.fillText(key, left, y);
      context.fillStyle = INK;
      context.font = `600 34px ${SANS}`;
      context.fillText(value, left + 340, y);
      y += 60;
    }

    y += 36;
    rounded(context, left, y, width, 300, 28, SUNKEN);
    context.fillStyle = FOREST;
    context.font = `600 30px ${SANS}`;
    context.fillText("SUGGESTED NEXT ACTION", left + 44, y + 70);
    context.fillStyle = INK;
    context.font = `400 44px ${SERIF}`;
    let actionY = y + 146;
    for (const line of wrap(context, data.action, width - 88, 3)) {
      context.fillText(line, left + 44, actionY);
      actionY += 56;
    }

    context.fillStyle = SOFT;
    context.font = `400 26px ${SANS}`;
    context.fillText("A report from neighbours, for neighbours. Conditions can change; check before you rely on it.", left, CARD_HEIGHT - 76);

    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob ? new File([blob], "commonground-report.png", { type: "image/png" }) : null;
  } catch {
    return null;
  }
}

export interface RecoveryCardData {
  code: string;
  look: string;
  /** Shown to whoever finds the phone. Never a phone number or address. */
  note?: string;
  where: string;
  date: string;
  link: string;
}

/** A QR code drawn straight into the canvas, so the card works as one image. */
function drawQr(context: CanvasRenderingContext2D, value: string, x: number, y: number, size: number) {
  try {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const cell = size / count;
    context.fillStyle = INK;
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.isDark(row, col)) context.fillRect(x + col * cell, y + row * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
  } catch {
    // Too long to encode: the card still carries the code and the link in text.
  }
}

const CARD_TALL = 1350;

/** The lost-phone recovery card as a PNG: the code, what the phone looks like, and where to bring it. */
export async function renderRecoveryCard(data: RecoveryCardData): Promise<File | null> {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_TALL;
    const context = canvas.getContext("2d");
    if (!context) return null;

    const left = 72;
    const width = CARD_WIDTH - left * 2;

    context.fillStyle = CREAM;
    context.fillRect(0, 0, CARD_WIDTH, CARD_TALL);
    context.fillStyle = FOREST;
    context.fillRect(0, 0, CARD_WIDTH, 230);
    context.fillStyle = CREAM;
    context.font = `600 34px ${SANS}`;
    context.fillText("CommonGround · FindIt", left, 96);
    context.font = `400 76px ${SERIF}`;
    context.fillText("Lost phone", left, 186);

    context.fillStyle = CLAY;
    context.font = `600 30px ${SANS}`;
    context.fillText("RECOVERY CODE", left, 320);
    context.fillStyle = INK;
    context.font = `400 150px ${SANS}`;
    context.fillText(data.code.split("").join(" "), left, 470);

    context.font = `400 46px ${SERIF}`;
    let y = 580;
    for (const line of wrap(context, data.look, width - 360, 3)) {
      context.fillText(line, left, y);
      y += 58;
    }

    rounded(context, CARD_WIDTH - left - 320, 530, 320, 320, 20, "#ffffff");
    drawQr(context, data.link, CARD_WIDTH - left - 296, 554, 272);

    y = Math.max(y, 890) + 40;
    context.strokeStyle = LINE;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(left + width, y);
    context.stroke();

    rounded(context, left, y + 44, width, 250, 28, SUNKEN);
    context.fillStyle = FOREST;
    context.font = `600 28px ${SANS}`;
    context.fillText("IF YOU FOUND THIS PHONE", left + 44, y + 108);
    context.fillStyle = INK;
    context.font = `400 36px ${SANS}`;
    let noteY = y + 168;
    for (const line of wrap(context, data.note ? `${data.note}` : "Open the link, or enter the code in FindIt, to tell the owner where it is.", width - 88, 2)) {
      context.fillText(line, left + 44, noteY);
      noteY += 48;
    }

    context.fillStyle = SOFT;
    context.font = `400 28px ${SANS}`;
    context.fillText(`Lost near ${data.where} · ${data.date}`, left, CARD_TALL - 150);
    context.fillText(data.link.replace(/^https?:\/\//, ""), left, CARD_TALL - 104);
    context.fillStyle = INK;
    context.font = `400 30px ${SANS}`;
    context.fillText("No phone number or address is on this card.", left, CARD_TALL - 56);

    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob ? new File([blob], "phone-recovery-card.png", { type: "image/png" }) : null;
  } catch {
    return null;
  }
}

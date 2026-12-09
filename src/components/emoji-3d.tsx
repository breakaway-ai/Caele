import Image from "next/image";
import { cn } from "cn";

const files = {
  "money-bag": "/emoji/money-bag.webp",
  coin: "/emoji/coin.webp",
  receipt: "/emoji/receipt.webp",
  taco: "/emoji/taco.webp",
  handshake: "/emoji/handshake.webp",
  popper: "/emoji/party-popper.webp",
  phone: "/emoji/phone.webp",
  airplane: "/emoji/airplane.webp",
  house: "/emoji/house.webp",
} as const;

export type EmojiName = keyof typeof files;

export function Emoji3D({
  name,
  size = 96,
  alt = "",
  className,
  float = true,
  priority = false,
  delay = "0s",
}: {
  name: EmojiName;
  size?: number;
  alt?: string;
  className?: string;
  float?: boolean;
  priority?: boolean;
  delay?: string;
}) {
  return (
    <Image
      src={files[name]}
      alt={alt}
      width={size}
      height={size}
      priority={priority}
      style={{ width: size, height: size, animationDelay: float ? delay : undefined }}
      className={cn("pointer-events-none select-none", float && "emoji-float", className)}
    />
  );
}

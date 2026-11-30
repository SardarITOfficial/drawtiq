const WIDTHS = [384, 640, 828, 1200, 1920];

/**
 * Size and format variants for images uploaded in the admin, served through
 * the site's image optimizer. The element stays a plain <img>, so layouts and
 * animations are untouched. Animated GIFs, SVGs and built-in assets are left
 * as they are.
 */
export function responsiveImage(src: string | null | undefined, sizes: string, maxWidth = 1920) {
  const url = src ?? "";
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/.+\.(png|jpe?g|webp)$/i.test(url)) {
    return { src: url };
  }
  const variant = (width: number) => `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;
  const widths = WIDTHS.filter((width) => width <= maxWidth);
  return {
    src: variant(widths[widths.length - 1]),
    srcSet: widths.map((width) => `${variant(width)} ${width}w`).join(", "),
    sizes,
  };
}

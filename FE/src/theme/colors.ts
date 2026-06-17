export const colors = {
  backgroundCream: "#FBF6F0",
  surfaceWhite: "#FFFFFF",
  warmSurface: "#FFF9F3",
  softCard: "#F8F1EA",
  primaryBurgundy: "#7A0830",
  deepBurgundy: "#4B061F",
  burgundyPressed: "#5F0627",
  goldPrimary: "#C9972B",
  goldLight: "#E8BF68",
  goldSoftBg: "#FFF1D2",
  cupidSoft: "#FCE8EF",
  cupidBorder: "#F5CAD7",
  premiumNavy: "#071521",
  navyCard: "#101B26",
  textPrimary: "#171717",
  // Secondary copy / supportive labels. ≥ 4.5:1 on backgroundCream.
  textSecondary: "#5E5A55",
  // Tertiary copy / placeholders only. ≥ 3:1 on backgroundCream (large text only).
  textMuted: "#7E7770",
  borderLight: "#EEE4DA",
  divider: "#EFE7DE",
  success: "#2DAA5C",
  successBg: "#E9F8EF",
  warning: "#D99022",
  warningBg: "#FFF3DC",
  danger: "#C93535",
  dangerBg: "#FDEAEA",
  iconBg: "#FFF4E5",
  softIconBg: "#F8EFE7",
} as const;

export type AppColor = keyof typeof colors;

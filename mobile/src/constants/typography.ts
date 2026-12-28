import { appColors } from "./app-theme";

export const typography = {
  regular: "BeVietnamPro_400Regular",
  medium: "BeVietnamPro_500Medium",
  semiBold: "BeVietnamPro_600SemiBold",
  bold: "BeVietnamPro_600SemiBold",
  extraBold: "BeVietnamPro_600SemiBold",
};

export const fontSizes = {
  xs: 12,
  sm: 13,
  base: 15,
  md: 16,
  lg: 18,
  xl: 19,
  "2xl": 22,
  "3xl": 28,
  "4xl": 32,
};

export const palette = {
  primary: appColors.primary,
  primaryDark: appColors.primaryDark,
  primarySoft: appColors.primarySoft,
  primaryLight: appColors.canvas,

  canvas: appColors.canvas,
  surface: "#FFFFFF",

  ink: appColors.ink,
  text: appColors.body,
  muted: appColors.muted,

  border: appColors.border,
  divider: "#E8F1F7",

  success: appColors.success,
  warning: appColors.warmInk,
  danger: appColors.danger,
};

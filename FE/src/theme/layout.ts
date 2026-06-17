export const spacing = {
  screen: 20,
  card: 16,
  smallCard: 12,
  section: 24,
  gap: 14,
} as const;

export const radius = {
  card: 24,
  cardLarge: 28,
  smallCard: 18,
  button: 22,
  bottomNav: 32,
  imageCard: 24,
  pill: 999,
} as const;

export const shadows = {
  card: {
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  cta: {
    shadowColor: "#7A0830",
    shadowOpacity: 0.18,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
} as const;


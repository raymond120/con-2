import { translate, type TranslationKey } from "@/i18n";
import type { Locale } from "@/theme/typography";
import { images } from "./images";

export type BookingStatus = "confirmed" | "pending" | "inProgress" | "cancelled" | "completed";

export type Booking = {
  id: string;
  serviceCode: string;
  titleKey: TranslationKey;
  dateKey: TranslationKey;
  locationKey: TranslationKey;
  status: BookingStatus;
  image: string;
};

export const bookings: Booking[] = [
  {
    id: "TCK-2026-0142",
    serviceCode: "luxury_car_rental",
    titleKey: "bookingSamples.luxuryCar.title",
    dateKey: "bookingSamples.luxuryCar.date",
    locationKey: "bookingSamples.luxuryCar.location",
    status: "inProgress",
    image: images.car,
  },
  {
    id: "TCK-2026-0131",
    serviceCode: "restaurant",
    titleKey: "bookingSamples.dinner.title",
    dateKey: "bookingSamples.dinner.date",
    locationKey: "bookingSamples.dinner.location",
    status: "confirmed",
    image: images.restaurant,
  },
  {
    id: "TCK-2026-0120",
    serviceCode: "airport_vip",
    titleKey: "bookingSamples.airport.title",
    dateKey: "bookingSamples.airport.date",
    locationKey: "bookingSamples.airport.location",
    status: "pending",
    image: images.airport,
  },
];

export function localizedBooking(booking: Booking, locale: Locale) {
  return {
    title: translate(locale, booking.titleKey),
    date: translate(locale, booking.dateKey),
    location: translate(locale, booking.locationKey),
  };
}


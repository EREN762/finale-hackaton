import { PrismaClient } from "@prisma/client";

export type SupportedLocation =
  | "KINSHASA"
  | "PARIS"
  | "DUBAI"
  | "MOROCCO"
  | "BRAZZAVILLE";

type LocationMeta = {
  latitude: number;
  longitude: number;
  pays: string;
  ville: string;
};

const LOCATION_MAP: Record<SupportedLocation, LocationMeta> = {
  KINSHASA: {
    latitude: -4.325,
    longitude: 15.322,
    pays: "RDC",
    ville: "Kinshasa",
  },
  PARIS: {
    latitude: 48.8566,
    longitude: 2.3522,
    pays: "France",
    ville: "Paris",
  },
  DUBAI: {
    latitude: 25.2048,
    longitude: 55.2708,
    pays: "Emirats Arabes Unis",
    ville: "Dubai",
  },
  MOROCCO: {
    latitude: 33.5731,
    longitude: -7.5898,
    pays: "Maroc",
    ville: "Casablanca",
  },
  BRAZZAVILLE: {
    latitude: -4.2634,
    longitude: 15.2429,
    pays: "Republique du Congo",
    ville: "Brazzaville",
  },
};

export class GeoService {
  constructor(private readonly prisma: PrismaClient) {}

  getAvailableLocations() {
    return Object.entries(LOCATION_MAP).map(([key, meta]) => ({
      code: key,
      ...meta,
    }));
  }

  getLocationByName(locationName: string): LocationMeta {
    const key = locationName.toUpperCase() as SupportedLocation;
    const location = LOCATION_MAP[key];
    if (!location) {
      throw new Error("Unsupported location");
    }
    return location;
  }

  async simulateUserLocation(userId: string, locationName: string) {
    const location = this.getLocationByName(locationName);
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        latitude: location.latitude,
        longitude: location.longitude,
        pays: location.pays,
        ville: location.ville,
        locationUpdatedAt: new Date(),
      },
    });
  }
}


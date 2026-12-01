import setClustering from "set-clustering";

import dayjs from "./date";
import { compareBlockHash } from "./phash";

const EARTH_RADIUS_M = 6371008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Computes Haversine distance in meters between two [lon, lat] points. */
function distanceMeters(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const areImagesSimilar = (image1, image2) => {
  if (
    image1.dateCreated &&
    image2.dateCreated &&
    Math.abs(dayjs(image1.dateCreated).diff(dayjs(image2.dateCreated), "seconds")) < 31
  ) {
    return 1;
  }

  if (
    image1.longitude &&
    image2.longitude &&
    distanceMeters(image1.longitude, image1.latitude, image2.longitude, image2.latitude) < 1
  ) {
    return 1;
  }

  if (
    !image1.dateCreated &&
    !image1.longitude &&
    Math.abs(compareBlockHash(image1.blockHash, image2.blockHash)) > 0.7
  ) {
    return 1;
  }

  return 0;
};

export const clusterResources = (resources) => {
  const cluster = setClustering(resources, areImagesSimilar);
  return cluster.similarGroups(0.5);
};

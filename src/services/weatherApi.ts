import type { GraphQLWeatherResult, WeatherResponse } from "../types/weather";

export const GRAPHQL_ENDPOINT = "https://weather-api.pace11.my.id/";

const WEATHER_QUERY = `
  query WeatherForecast($id: String!) {
    weather(id: $id) {
      sumber
      data {
        cuaca {
          analysis_date
          datetime
          hu
          image
          local_datetime
          t
          tcc
          time_index
          tp
          utc_datetime
          vs
          vs_text
          wd
          wd_deg
          wd_to
          weather
          weather_desc
          weather_desc_en
          ws
        }
        lokasi {
          adm1
          adm2
          adm3
          adm4
          desa
          kecamatan
          kotkab
          lat
          lon
          provinsi
          timezone
          type
        }
      }
      lokasi {
        adm1
        adm2
        adm3
        adm4
        desa
        kecamatan
        kotkab
        lat
        lon
        provinsi
        timezone
      }
    }
  }
`;

type NominatimResponse = {
  display_name?: string;
  address?: {
    village?: string;
    suburb?: string;
    neighbourhood?: string;
    municipality?: string;
    city_district?: string;
    city?: string;
    county?: string;
    state?: string;
  };
};

export type DetectedLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
  queryName: string | null;
  displayName: string | null;
  address: NominatimResponse["address"] | null;
  adm4Code: string | null;
};

export type RegionSearchItem = {
  id?: string;
  code?: string;
  adm1?: string;
  adm2?: string;
  adm3?: string;
  adm4?: string;
  nama?: string;
  name?: string;
  desa?: string;
  kelurahan?: string;
  kecamatan?: string;
  kotkab?: string;
  kabupaten?: string;
  kota?: string;
  provinsi?: string;
  province?: string;
  full_path?: string;
  level?: "province" | "district" | "subdistrict" | "village" | string;
  parent_code?: string;
  type?: string;
};

type RegionSearchResponse =
  | RegionSearchItem[]
  | {
      data?: RegionSearchItem[];
      results?: RegionSearchItem[];
    };

export async function fetchWeatherById(id: string): Promise<WeatherResponse> {
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: WEATHER_QUERY,
      variables: { id },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gagal mengambil data cuaca. Status: ${response.status}`);
  }

  const result = (await response.json()) as GraphQLWeatherResult;

  if (result.errors && result.errors.length > 0) {
    throw new Error(result.errors[0]?.message ?? "GraphQL API error");
  }

  if (!result.data?.weather) {
    throw new Error("Data cuaca tidak ditemukan.");
  }

  return result.data.weather;
}

export async function searchRegions(
  query: string,
): Promise<RegionSearchItem[]> {
  const trimmedQuery = query.trim();

  if (trimmedQuery.length < 2) {
    return [];
  }

  const response = await fetch(
    `https://bmkg-restapi.vercel.app/v1/wilayah/search?q=${encodeURIComponent(
      trimmedQuery,
    )}&limit=100`,
  );

  if (!response.ok) {
    throw new Error("Gagal mencari wilayah Indonesia.");
  }

  const result = (await response.json()) as RegionSearchResponse;
  const regions = Array.isArray(result)
    ? result
    : (result.data ?? result.results ?? []);

  return regions
    .filter((region) => getRegionCode(region))
    .filter((region) => isAdm2Code(getRegionCode(region) ?? ""));
}

export async function resolveRegionCodeToAdm4(
  code: string,
): Promise<string | null> {
  if (isAdm4Code(code)) {
    return code;
  }

  if (isAdm3Code(code)) {
    const villages = await fetchRegionChildren("villages", "subdistrict", code);
    return getRegionCode(villages[0] ?? {}) ?? null;
  }

  if (isAdm2Code(code)) {
    const subdistricts = await fetchRegionChildren(
      "subdistricts",
      "district",
      code,
    );
    const firstSubdistrictCode = getRegionCode(subdistricts[0] ?? {});

    if (!firstSubdistrictCode) {
      return null;
    }

    return resolveRegionCodeToAdm4(firstSubdistrictCode);
  }

  if (isAdm1Code(code)) {
    const districts = await fetchRegionChildren("districts", "province", code);
    const firstDistrictCode = getRegionCode(districts[0] ?? {});

    if (!firstDistrictCode) {
      return null;
    }

    return resolveRegionCodeToAdm4(firstDistrictCode);
  }

  return null;
}

export function getRegionCode(region: RegionSearchItem): string | null {
  return region.adm4 ?? region.code ?? region.id ?? null;
}

export function getRegionLabel(region: RegionSearchItem): string {
  if (region.full_path) {
    return region.full_path;
  }

  return [
    region.desa ?? region.kelurahan ?? region.nama ?? region.name,
    region.kecamatan,
    region.kotkab ?? region.kabupaten ?? region.kota,
    region.provinsi ?? region.province,
  ]
    .filter(Boolean)
    .join(", ");
}

export async function getAdm4ByCoordinates(
  lat: number,
  lon: number,
): Promise<string | null> {
  try {
    const locationInfo = await getLocationInfoFromCoordinates(lat, lon);

    if (!locationInfo.queryName) {
      return null;
    }

    const regions = await searchRegions(locationInfo.queryName);
    const candidateCode = getRegionCode(regions[0] ?? {});

    return candidateCode ? resolveRegionCodeToAdm4(candidateCode) : null;
  } catch (error) {
    console.error("Gagal mendapatkan kode wilayah dari koordinat:", error);
    return null;
  }
}

export async function autoDetectLocation(): Promise<DetectedLocation | null> {
  if (!navigator.geolocation) {
    return null;
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const locationInfo = await getLocationInfoFromCoordinates(
          latitude,
          longitude,
        );

        const regions = locationInfo.queryName
          ? await searchRegions(locationInfo.queryName)
          : [];
        const candidateCode = getRegionCode(regions[0] ?? {});
        const adm4Code = candidateCode
          ? await resolveRegionCodeToAdm4(candidateCode)
          : null;

        resolve({
          latitude,
          longitude,
          accuracy,
          queryName: locationInfo.queryName,
          displayName: locationInfo.displayName,
          address: locationInfo.address,
          adm4Code,
        });
      },
      () => {
        resolve(null);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    );
  });
}

export async function autoDetectLocationCode(): Promise<string | null> {
  const detectedLocation = await autoDetectLocation();
  return detectedLocation?.adm4Code ?? null;
}

async function getLocationInfoFromCoordinates(
  lat: number,
  lon: number,
): Promise<{
  queryName: string | null;
  displayName: string | null;
  address: NominatimResponse["address"] | null;
}> {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`,
  );

  if (!response.ok) {
    return { queryName: null, displayName: null, address: null };
  }

  const result = (await response.json()) as NominatimResponse;
  const address = result.address;

  if (!address) {
    return {
      queryName: null,
      displayName: result.display_name ?? null,
      address: null,
    };
  }

  return {
    queryName:
      address.city ??
      address.municipality ??
      address.county ??
      address.city_district ??
      address.suburb ??
      address.village ??
      address.neighbourhood ??
      null,
    displayName: result.display_name ?? null,
    address,
  };
}

async function fetchRegionChildren(
  endpoint: "districts" | "subdistricts" | "villages",
  queryKey: "province" | "district" | "subdistrict",
  code: string,
): Promise<RegionSearchItem[]> {
  const response = await fetch(
    `https://bmkg-restapi.vercel.app/v1/wilayah/${endpoint}?${queryKey}=${encodeURIComponent(
      code,
    )}`,
  );

  if (!response.ok) {
    return [];
  }

  const result = (await response.json()) as RegionSearchResponse;
  return Array.isArray(result) ? result : (result.data ?? result.results ?? []);
}

function isAdm1Code(code: string): boolean {
  return /^\d{2}$/.test(code);
}

function isAdm2Code(code: string): boolean {
  return /^\d{2}\.\d{2}$/.test(code);
}

function isAdm3Code(code: string): boolean {
  return /^\d{2}\.\d{2}\.\d{2}$/.test(code);
}

function isAdm4Code(code: string): boolean {
  return /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test(code);
}

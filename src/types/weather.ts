export interface Lokasi {
  adm1?: string; // ID Provinsi
  adm2?: string; // ID Kabupaten/Kota
  adm3?: string; // ID Kecamatan
  adm4?: string; // ID Kelurahan
  desa?: string;
  kecamatan?: string;
  kotkab?: string;
  lat?: string | number;
  lon?: string | number;
  long?: string | number;
  provinsi?: string;
  timezone?: string;
  type?: string;
}

export interface CuacaData {
  analysis_date: string;
  datetime: string;
  hu: string; // Kelembapan (%)
  image: string; // URL / Kode gambar cuaca dari BMKG
  local_datetime: string;
  t: string; // Suhu (°C)
  tcc: string; // Tutupan awan (%)
  time_index: string;
  tp: string;
  utc_datetime: string;
  vs: string;
  vs_text: string;
  wd: string; // Arah angin (misal: "NNE")
  wd_deg: string; // Derajat arah angin
  wd_to: string;
  weather: string; // Kode kondisi cuaca (misal: "60" untuk Hujan Sedang)
  weather_desc: string; // Deskripsi cuaca Bahasa Indonesia (misal: "Hujan Ringan")
  weather_desc_en: string; // Deskripsi cuaca Bahasa Inggris
  ws: string; // Kecepatan angin (km/jam)
}

export interface WeatherDataItem {
  cuaca: CuacaData[] | CuacaData[][];
  lokasi: Lokasi;
}

export interface WeatherResponse {
  sumber: string;
  data: WeatherDataItem | WeatherDataItem[];
  lokasi: Lokasi;
}

export interface GraphQLWeatherResult {
  data: {
    weather: WeatherResponse;
  };
  errors?: Array<{ message: string }>;
}

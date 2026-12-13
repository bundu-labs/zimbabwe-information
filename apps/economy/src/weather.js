// Current weather in each provincial capital, from mukoko weather (weather.mukoko.com), read
// through a service binding to its Worker (mukoko-weather-api) in the same Cloudflare account.
// Its forecasts blend ECMWF, NOAA, DWD, ECCC, Meteo-France, UK Met Office, CMA and JMA via
// Open-Meteo (CC BY 4.0), with MET Norway (CC BY 4.0) when Open-Meteo is unavailable.
export const CAPITALS = [
  { province: "Harare", city: "Harare", lat: -17.829, lon: 31.054 },
  { province: "Bulawayo", city: "Bulawayo", lat: -20.15, lon: 28.583 },
  { province: "Manicaland", city: "Mutare", lat: -18.971, lon: 32.671 },
  {
    province: "Mashonaland Central",
    city: "Bindura",
    lat: -17.302,
    lon: 31.331,
  },
  {
    province: "Mashonaland East",
    city: "Marondera",
    lat: -18.185,
    lon: 31.552,
  },
  { province: "Mashonaland West", city: "Chinhoyi", lat: -17.362, lon: 30.2 },
  { province: "Masvingo", city: "Masvingo", lat: -20.073, lon: 30.833 },
  { province: "Matabeleland North", city: "Lupane", lat: -18.931, lon: 27.807 },
  { province: "Matabeleland South", city: "Gwanda", lat: -20.939, lon: 29.012 },
  { province: "Midlands", city: "Gweru", lat: -19.45, lon: 29.817 },
];

const API = "https://weather-api.mukoko.com";

// One call per capital to mukoko weather's public /v1/weather route.
export async function loadWeather(env) {
  const call = (url) =>
    env && env.WEATHER
      ? env.WEATHER.fetch(
          new Request(url, { headers: { accept: "application/json" } }),
        )
      : fetch(url, { headers: { accept: "application/json" } });
  let provider = null;
  const cities = await Promise.all(
    CAPITALS.map(async (c) => {
      const r = await call(`${API}/v1/weather?lat=${c.lat}&lon=${c.lon}`);
      if (!r.ok)
        throw new Error(
          `mukoko weather returned HTTP ${r.status} for ${c.city}`,
        );
      provider = provider || r.headers.get("x-weather-provider");
      const w = await r.json();
      const cur = w.current || {};
      const day = w.daily || {};
      return {
        ...c,
        time: cur.time || null,
        temp: cur.temperature_2m ?? null,
        feels: cur.apparent_temperature ?? null,
        humidity: cur.relative_humidity_2m ?? null,
        code: cur.weather_code ?? null,
        wind: cur.wind_speed_10m ?? null,
        rain: cur.precipitation ?? null,
        isDay: cur.is_day ?? null,
        high: day.temperature_2m_max ? day.temperature_2m_max[0] : null,
        low: day.temperature_2m_min ? day.temperature_2m_min[0] : null,
        rainChance: day.precipitation_probability_max
          ? day.precipitation_probability_max[0]
          : null,
      };
    }),
  );
  return {
    source: "mukoko-weather",
    provider,
    via: env && env.WEATHER ? "service-binding" : "https",
    cities,
  };
}

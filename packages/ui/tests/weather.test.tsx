import { expect, it } from "vitest";
import { advanceWeather, createWeather } from "../src/orb-weather.js";

it("sends one traveling front per attack, then lets the storm fade", () => {
  const weather = createWeather();
  const play = (volume: number, frames: number) => {
    for (let i = 0; i < frames; i++) advanceWeather(weather, volume, 1 / 60);
  };
  play(0.025, 60);
  expect(weather.strengths[0]).toBe(0);
  play(1, 30);
  expect(weather.gust).toBeGreaterThan(0.85);
  expect(Array.from(weather.strengths)).toEqual([1, 0, 0, 0]);
  play(0, 18);
  const age = weather.ages[0];
  expect(weather.gust).toBeGreaterThan(0.4);
  play(0.95, 1);
  expect(weather.ages[0]).toBe(0);
  expect(weather.ages[1]).toBeGreaterThan(age);
  expect(weather.strengths[1]).toBe(1);
  play(0, 240);
  expect(weather.gust).toBeLessThan(0.01);
  expect(Array.from(weather.ages)).toEqual([2, 2, 2, 2]);
});

it("keeps at most four recent fronts and ignores rapid retriggers", () => {
  const weather = createWeather();
  for (let i = 0; i < 12; i++) {
    advanceWeather(weather, 1, 0.05);
    advanceWeather(weather, 0, 0.05);
  }
  const ages = weather.ages;
  expect(ages.length).toBe(4);
  for (let i = 1; i < ages.length; i++) {
    expect(ages[i] - ages[i - 1]).toBeGreaterThan(0.235);
    expect(weather.strengths[i]).toBeGreaterThan(0);
  }
});

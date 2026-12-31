import { afterEach, describe, expect, it, vi } from "vitest";
import { runFetcher } from "@/lib/fetchers";
import type { FetcherTag } from "@/lib/indicators";
import { coreIndex, parseGsec10y, parseRepoRate, parseReserveRatio, parseTbill91 } from "@/lib/official-fetchers";
import {
  parseCorporateSales,
  parseCredit,
  parseCurrentAccount,
  parseFxReserves,
  parseGnpa,
  parseHouseholdExpectations,
  parseLaf,
  parseM3,
  parseProjection,
  parseWacr,
} from "@/lib/rbi-releases";
import { currentRates, listDocuments } from "@/lib/rbi-site";
import { SourceClient, SourceReader } from "@/lib/source-client";
import { formFields, tableRows, toNumber } from "@/lib/source-parsing";

// Values and field names below are copied from the live sources in December
// 2026. The pages around RBI's numbers are reconstructions.

const NOW = new Date("2026-12-31T15:30:00Z");

const row = (...cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
const table = (...rows: string[]) => `<table>${rows.join("")}</table>`;

/** Runs a fetcher without the waits between attempts. */
const run = (tag: FetcherTag, now = NOW) => runFetcher(tag, new SourceReader(new SourceClient([0, 0])), now);

/** Answers each request with the first route whose key is part of the URL, or of the URL and form of a post. */
function mockFetch(routes: Record<string, unknown>) {
  const mock = vi.fn(async (input: string, init?: RequestInit) => {
    const request = init?.body ? `${input} ${decodeURIComponent(String(init.body))}` : input;
    const key = Object.keys(routes).find((k) => request.includes(k));
    if (!key) return new Response("not found", { status: 404 });
    const body = routes[key];
    if (body instanceof Response) return body.clone();
    return typeof body === "string" ? new Response(body) : Response.json(body);
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

/** An RBI page: the site's menus and the page's own data, embedded as JSON. */
function rbiPage(api: string, body: unknown) {
  const base = "httpState|GET|https://services.rbi.org.in/content/api/v1";
  const state = { [`${base}/layout?lang=en`]: { body: { sections: [] } }, [`${base}${api}?lang=en`]: { body } };
  return `<html><script id="ng-state" type="application/json">${JSON.stringify(state).replace(/</g, "\\u003C")}</script></html>`;
}

const mospi = (data: unknown[]) => ({ data, meta_data: { page: 1 }, msg: "Data fetched successfully", statusCode: true });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("toNumber", () => {
  it("reads Indian digit grouping and signs, and rejects anything else", () => {
    expect(toNumber("8,08,562.32")).toBe(808562.32);
    expect(toNumber("-28,064.80")).toBe(-28064.8);
    expect(toNumber("−802")).toBe(-802);
    for (const bad of ["-", "", "4.30-5.75", null, undefined, Number.NaN]) expect(toNumber(bad)).toBeNull();
  });
});

describe("MoSPI", () => {
  const cpiRow = (month: string, sector: string, inflation: string | null, division = "CPI (General)") => ({
    base_year: "2024", series: "Current", year: "2026", month, state: "All India", sector, division,
    group: null, class: null, sub_class: null, item: null, code: null, index: "110.43", inflation, imputation: null,
  });

  it("takes the combined all-India headline of the latest month", async () => {
    mockFetch({
      "month_code=11&": mospi([cpiRow("November", "Rural", "6.74"), cpiRow("November", "Urban", "5.46"), cpiRow("November", "Combined", "6.17")]),
      "month_code=10&": mospi([cpiRow("October", "Combined", "5.90"), cpiRow("October", "Combined", "9.99", "Food and beverages")]),
      "month_code=9&": mospi([]),
    });
    expect(await run("mospi-cpi")).toMatchObject({ value: "6.17", asOf: "Nov 2026 print, MoSPI" });
  });

  // November 2026 and November 2025, as published.
  const indices = (year: string, [all, ...rest]: number[], householdFuel: number, vehicleFuel: number) => {
    const codes = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "13"];
    const base = { ...cpiRow("November", "Combined", "1.00"), year };
    return [
      { ...base, index: String(all) },
      ...rest.map((index, i) => ({ ...base, division: `Division ${codes[i]}`, code: codes[i], index: String(index) })),
      { ...base, division: "Food and beverages", group: "Food", code: "01.1", index: "113.89", inflation: "9.04" },
      { ...base, division: "Housing", group: "Electricity, gas and other fuels", code: "04.5", index: String(householdFuel), inflation: "4.32" },
      { ...base, division: "Transport", group: "Operation", class: "Fuels", code: "07.2.2", index: String(vehicleFuel), inflation: "7.61" },
    ];
  };
  const nov2026 = indices("2026", [110.43, 113.44, 109.34, 111.57, 105.05, 107.46, 106.18, 106.55, 106.79, 106.63, 109.27, 116.6, 121.51], 104.98, 107.5);

  it("reads food and fuel inflation from their own rows", async () => {
    mockFetch({ "month_code=11&": mospi(nov2026), "month_code=": mospi([]) });
    expect((await run("mospi-cpi-food"))?.value).toBe("9.04");
    expect((await run("mospi-cpi-fuel"))?.value).toBe("4.32");
  });

  it("computes core inflation from the indices of the month and of a year before", async () => {
    // Every index a year earlier is the same fraction of today's, so core inflation must be 5%.
    const yearAgo = nov2026.map((r) => ({ ...r, year: "2025", index: String(Number(r.index) / 1.05) }));
    mockFetch({ "year=2026&month_code=11&": mospi(nov2026), "year=2025&month_code=11&": mospi(yearAgo), "month_code=": mospi([]) });
    expect(await run("mospi-cpi-core")).toMatchObject({ value: "5.0", asOf: "Nov 2026 print, computed from MoSPI indices" });
  });

  it("leaves food and fuels out of core, and refuses a basket whose weights changed", () => {
    const with_ = (code: string, index: string) => nov2026.map((r) => (r.code === code ? { ...r, index } : r));
    expect(coreIndex(with_("01.1", "500"))).toBe(coreIndex(nov2026));
    // Vehicle fuel is taken out of transport, so a higher fuel index leaves less for the rest.
    expect(coreIndex(with_("07.2.2", "120"))).toBeLessThan(coreIndex(nov2026));
    expect(() => coreIndex(with_("13", "150"))).toThrow("no longer add up");
    expect(() => coreIndex(nov2026.filter((r) => r.code !== "04.5"))).toThrow("04.5 was not found");
  });

  it("asks for the previous year's months in January", async () => {
    const mock = mockFetch({ "month_code=": mospi([cpiRow("December", "Combined", "6.40")]) });
    await run("mospi-cpi", new Date("2027-01-13T15:30:00Z"));
    const asked = mock.mock.calls.map(([url]) => new URL(url).searchParams);
    expect(asked.map((p) => `${p.get("year")}-${p.get("month_code")}`)).toEqual(["2026-12", "2026-11", "2026-10"]);
  });

  it("fails rather than fall back to an older month when one request fails", async () => {
    mockFetch({
      "month_code=11&": new Response("", { status: 502 }),
      "month_code=": mospi([cpiRow("October", "Combined", "5.90")]),
    });
    await expect(run("mospi-cpi", NOW)).rejects.toThrow("MoSPI answered HTTP 502");
  });

  it("rejects missing and implausible inflation", async () => {
    mockFetch({ getCPIData: mospi([]) });
    await expect(run("mospi-cpi", NOW)).rejects.toThrow("not found");
    mockFetch({ getCPIData: mospi([cpiRow("November", "Combined", "110.43")]) });
    await expect(run("mospi-cpi", NOW)).rejects.toThrow("plausible range");
  });

  it("reads the latest IIP growth whatever the row order", async () => {
    const iip = (month: string, growth_rate: string) => ({
      base_year: "2022-23", year: 2026, month, type: "General", category: "General", sub_category: "", index: "117.8", growth_rate,
    });
    mockFetch({ getIipData: mospi([iip("October", "14.2"), iip("November", "2.8"), iip("January", "4.1")]) });
    expect(await run("mospi-iip", NOW)).toMatchObject({ value: "2.8", asOf: "Nov 2026, MoSPI (2022-23 base)" });
  });

  it("reads constant-price GDP growth of the latest quarter", async () => {
    const gdp = (year: string, quarter: string, constant_price: string | null) => ({
      base_year: "2022-23", series: "Current", year, indicator: "GDP Growth Rate", frequency: "Quarterly",
      revision: null, quarter, current_price: "10.3", constant_price, unit: "%",
    });
    mockFetch({ getNASData: mospi([gdp("2026-27", "Q1", "7.8"), gdp("2026-27", "Q2", null), gdp("2025-26", "Q4", "7.1")]) });
    expect(await run("mospi-gdp")).toMatchObject({ value: "7.8", asOf: "Q1 FY2026-27, NSO quarterly estimate" });
  });

  it("rejects an answer that isn't the documented JSON", async () => {
    mockFetch({ getNASData: "<html>Maintenance</html>" });
    await expect(run("mospi-gdp")).rejects.toThrow("did not answer with JSON");
    mockFetch({ getNASData: { statusCode: false, message: "Invalid request body" } });
    await expect(run("mospi-gdp")).rejects.toThrow("unexpected format");
  });
});

describe("IMF", () => {
  // Cut down from the live answer: years and values are linked by position.
  const body = {
    meta: {},
    data: {
      dataSets: [{ structure: 0, action: "Replace", series: { "0:0:0": { attributes: [0], observations: { "0": ["7.818816"], "1": ["7.011559"], "2": ["7.115083"] } } } }],
      structures: [{ dimensions: { series: [], observation: [{ id: "TIME_PERIOD", values: [{ value: "2025" }, { value: "2026" }, { value: "2027" }] }] } }],
    },
  };

  it("uses the current Indian fiscal year", async () => {
    mockFetch({ "api.imf.org": body });
    expect(await run("imf-gdp-forecast")).toMatchObject({ value: "7.0", asOf: "IMF WEO, FY2026-27 projection" });
    expect((await run("imf-gdp-forecast", new Date("2027-03-31T00:00:00Z")))?.value).toBe("7.0");
    expect((await run("imf-gdp-forecast", new Date("2027-04-01T00:00:00Z")))?.value).toBe("7.1");
  });

  it("fails when the year or the documented format is missing", async () => {
    mockFetch({ "api.imf.org": body });
    await expect(run("imf-gdp-forecast", new Date("2030-06-01T00:00:00Z"))).rejects.toThrow("not found");
    mockFetch({ "api.imf.org": { data: { dataSets: [] } } });
    await expect(run("imf-gdp-forecast")).rejects.toThrow("unexpected format");
  });
});

describe("RBI Current Rates", () => {
  const rate = (label: string, value: string, asOf = "December 30, 2026") => ({ label, value, asOf });
  const rates = [
    rate("Policy Repo Rate", "6.00%"),
    rate("Bank Rate", "6.25%"),
    rate("CRR", "3.00%"),
    rate("SLR", "18.00%"),
    rate("6.53% GS 2031", "7.1442%"),
    rate("6.94% GS 2036", "7.2699%"),
    rate("7.06% GS 2041", "7.4327%"),
    rate("182 day T-bills", "6.6192%"),
    rate("91 day T-bills", "6.1077%"),
  ];

  it("reads every row of the page with its date", async () => {
    const card = (label: string, groups: unknown[]) => ({ widget: "current_rate_card", data: { rates: { asOn: { label }, groups } } });
    mockFetch({
      "/current-rates": rbiPage("/current-rates", {
        sections: [
          { widget: "section_nav", data: { items: [] } },
          card("December 30, 2026", [{ rows: [{ label: "Policy Repo Rate", current: "6.00%" }] }]),
          card("December 30, 2026", [{ rows: [] }, { rows: [{ label: "91 day T-bills", current: " 6.1077% ", asOf: "December 23, 2026" }] }]),
        ],
      }),
    });
    expect(await currentRates(new SourceReader())).toEqual([rate("Policy Repo Rate", "6.00%"), rate("91 day T-bills", "6.1077%", "December 23, 2026")]);
    expect(await run("rbi-repo-rate")).toMatchObject({ value: "6.00", asOf: "RBI Current Rates · December 30, 2026" });
  });

  it("says so when the page no longer carries its data", async () => {
    mockFetch({ "/current-rates": "<html>New layout</html>" });
    await expect(run("rbi-crr")).rejects.toThrow("no data in it");
    mockFetch({ "/current-rates": rbiPage("/something-else", {}) });
    await expect(run("rbi-crr")).rejects.toThrow("no /v1/current-rates? data");
  });

  it("rejects a repo rate that is missing, implausible or not a multiple of 25 bp", () => {
    expect(() => parseRepoRate(rates.slice(1))).toThrow("not found");
    expect(() => parseRepoRate([rate("Policy Repo Rate", "5.75% - 6.00%")])).toThrow("not found");
    expect(() => parseRepoRate([rate("Policy Repo Rate", "25.00%")])).toThrow("plausible range");
    expect(() => parseRepoRate([rate("Policy Repo Rate", "1.00%")])).toThrow("plausible range");
    expect(() => parseRepoRate([rate("Policy Repo Rate", "6.10%")])).toThrow("multiple of 0.25");
  });

  it("reads the reserve ratios", () => {
    expect(parseReserveRatio(rates, "CRR").value).toBe("3.00");
    expect(parseReserveRatio(rates, "SLR").value).toBe("18.00");
    expect(() => parseReserveRatio([rate("CRR", "45.00%")], "CRR")).toThrow("plausible range");
    expect(() => parseReserveRatio([], "SLR")).toThrow("not found");
  });

  it("reads the 91-day T-bill cut-off, not a longer one", () => {
    expect(parseTbill91(rates).value).toBe("6.11");
    expect(() => parseTbill91(rates.slice(0, -1))).toThrow("not found");
  });

  it("reads the yield of the bond closest to ten years", () => {
    expect(parseGsec10y(rates, NOW)).toMatchObject({ value: "7.27", asOf: "RBI Current Rates · December 30, 2026" });
    expect(parseGsec10y(rates, new Date("2027-02-01T00:00:00Z")).value).toBe("7.27");
    expect(() => parseGsec10y(rates, new Date("2029-02-01T00:00:00Z"))).toThrow("ten years");
  });
});

describe("RBI press releases", () => {
  const item = (nid: number, title: string, date_iso = "2026-12-28T11:00:00") => ({ nid, title, slug: `press-releases/r-${nid}`, date_iso });
  const list = (...items: unknown[]) => rbiPage("/listing/items", { items });
  const release = (id: number, body: string | null) =>
    rbiPage(`/press-releases/r-${id}`, { title: "A release", sections: [{ widget: "press_release_hero", data: {} }, { widget: "press_release_content", data: { body } }] });
  const SEARCH = "/press-releases?q=";
  const moneyMarketList = list(
    item(64146, "Money Market Operations as on December 07, 2026"),
    item(64152, "Money Market Operations as on December 08, 2026"),
    item(64153, "Corrigendum to Money Market Operations as on December 01, 2026", "2026-12-29T11:00:00"),
  );

  const moneyMarket = (date: string, call = ["14,957.57", "5.57", "4.30-5.75"], net = "-28,064.80") =>
    `<b>Money Market Operations as on ${date}</b>` +
    table(
      row("A. Overnight Segment (I+II+III+IV)", "8,08,562.32", "5.58", "4.00-7.50"),
      row("I. Call Money", ...call),
      row("E. Net liquidity injected from outstanding operations [injection (+)/absorption (-)]*", "", "", "", "12,782.20"),
      row("F. Net liquidity injected (outstanding including today&#39;s operations) [injection (+)/absorption (-)]*", "", "", "", net, ""),
    );

  const wss = table(
    row("<b>2. Foreign Exchange Reserves*</b>"),
    row("Item", "As on December 18, 2026", "Variation over"),
    row("1 Total Reserves", "6471516", "700869", "-18716", "-1173", "-82345", "9762", "275161", "7551"),
    row("4. Scheduled Commercial Banks - Business in India"),
    row("Item", "Outstanding as on Dec. 15, 2026", "Variation over"),
    row("7a Bank Credit", "23543536", "55096", "1451400", "2183639", "2108491", "3848164"),
    row("7a.2 Non-food credit", "23407081", "56548", "1403981", "2117455", "2076848", "3795658"),
    row("6. Money Stock: Components and Sources"),
    row("M3", "31453126", "33584513", "-339511", "-1.00", "1771751", "6.49", "2131388", "6.78", "2468333", "9.28", "4526173", "15.58"),
  );

  it("lists releases newest first, and by number within a day", async () => {
    mockFetch({ [SEARCH]: list(item(1, "B"), item(2, "C"), item(9, "A", "2026-12-24T11:00:00"), item(3, "D", "2026-12-29T00:00:00")) });
    expect((await listDocuments(new SourceReader(), "/press-releases?q=x", {})).map((r) => r.title)).toEqual(["D", "C", "B", "A"]);
  });

  it("reads rows without end tags and inside nested tables", () => {
    expect(tableRows("<table><tr><td><table><tr><td>M3<td>1<td>&nbsp;<td>2</table>")).toEqual([[], ["M3", "1", "2"]]);
  });

  it("shows absorbed liquidity as a surplus in lakh crore", () => {
    expect(parseLaf(moneyMarket("December 01, 2026"))).toMatchObject({
      value: "0.28",
      asOf: "RBI Money Market Operations · December 01, 2026",
      note: expect.stringContaining("net surplus of ₹0.28 lakh crore"),
    });
    expect(parseLaf(moneyMarket("December 01, 2026", undefined, "1,20,000.00"))).toMatchObject({
      value: "-1.20",
      note: expect.stringContaining("net deficit of ₹1.20 lakh crore"),
    });
    expect(() => parseLaf("<table></table>")).toThrow("not found");
  });

  it("reads the call money rate, not the volume or another segment", () => {
    expect(parseWacr(moneyMarket("December 01, 2026"))?.value).toBe("5.57");
    expect(parseWacr(moneyMarket("December 06, 2026", ["0.00", "-", "-"]))).toBeNull();
    expect(() => parseWacr("<table></table>")).toThrow("not found");
  });

  it("goes back a day when no call money was traded", async () => {
    mockFetch({
      "r-64152": release(64152, moneyMarket("December 08, 2026", ["0.00", "-", "-"])),
      "r-64146": release(64146, moneyMarket("December 07, 2026")),
      [SEARCH]: moneyMarketList,
    });
    expect(await run("rbi-wacr")).toMatchObject({ value: "5.57", asOf: expect.stringContaining("December 07") });
  });

  it("reads reserves, credit and M3 from the weekly supplement", () => {
    expect(parseFxReserves(wss)).toMatchObject({ value: "700.87", asOf: "RBI WSS, week ended December 18, 2026" });
    expect(parseCredit(wss)).toMatchObject({ value: "19.4", asOf: "RBI WSS, fortnight ended Dec 15, 2026" });
    expect(parseM3(wss)).toMatchObject({ value: "15.6", asOf: "RBI WSS, fortnight ended Dec 15, 2026" });
  });

  it("rejects a supplement whose columns changed", () => {
    expect(() => parseCredit(wss.replace("<td>56548</td>", ""))).toThrow("not found");
    expect(() => parseM3(wss.replace("<td>-1.00</td>", ""))).toThrow("not found");
    expect(() => parseM3(wss.replace("15.58", "9.28"))).toThrow("does not match");
    expect(() => parseFxReserves(wss.replace("<td>6471516</td>", ""))).toThrow("plausible range");
  });

  it("shares requests between cards that read the same page", async () => {
    const mock = mockFetch({
      "r-64124": release(64124, wss),
      [SEARCH]: list(item(64124, "Reserve Bank of India – Bulletin Weekly Statistical Supplement – Extract")),
    });
    const client = new SourceClient();
    const values = await Promise.all((["rbi-fx-reserves", "rbi-credit", "rbi-m3"] as const).map((tag) => runFetcher(tag, new SourceReader(client))));
    expect(values.map((v) => v?.value)).toEqual(["700.87", "19.4", "15.6"]);
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("passes over a release that can't be parsed or is only a PDF", async () => {
    for (const odd of ["<p>Corrigendum</p>", null]) {
      mockFetch({ "r-64152": release(64152, odd), "r-64146": release(64146, moneyMarket("December 07, 2026")), [SEARCH]: moneyMarketList });
      expect(await run("rbi-laf")).toMatchObject({ asOf: expect.stringContaining("December 07") });
    }
  });

  it("fails rather than go back when RBI doesn't serve the newest release", async () => {
    mockFetch({
      "r-64152": new Response("", { status: 502 }),
      "r-64146": release(64146, moneyMarket("December 07, 2026")),
      [SEARCH]: moneyMarketList,
    });
    await expect(run("rbi-laf")).rejects.toThrow("RBI answered HTTP 502");
  });

  it("reports the parse error when no recent release is readable", async () => {
    mockFetch({ "r-64152": release(64152, "<p>New layout</p>"), "r-64146": release(64146, "<p>New layout</p>"), [SEARCH]: moneyMarketList });
    await expect(run("rbi-laf")).rejects.toThrow("Net liquidity (₹ crore) was not found");
  });

  it("asks RBI's data service when a page comes without its list", async () => {
    const answer = { items: [item(64146, "Money Market Operations as on December 07, 2026")] };
    const mock = mockFetch({
      "services.rbi.org.in": answer,
      "r-64146": release(64146, moneyMarket("December 07, 2026")),
      [SEARCH]: rbiPage("/press-releases", { sections: [] }),
    });
    expect(await run("rbi-laf")).toMatchObject({ asOf: expect.stringContaining("December 07") });
    expect(mock.mock.calls[1]?.[0]).toContain("content_type=press_releases&search=Money+Market+Operations+as+on");
  });

  it("names RBI's data service when that is down too", async () => {
    mockFetch({ "services.rbi.org.in": new Response("", { status: 502 }), [SEARCH]: rbiPage("/press-releases", { sections: [] }) });
    await expect(run("rbi-laf")).rejects.toThrow("RBI's data service answered HTTP 502");
  });

  it("says so when RBI has no release of the kind at all", async () => {
    mockFetch({ [SEARCH]: list(item(1, "Money Market Operations: a history")) });
    await expect(run("rbi-laf")).rejects.toThrow("finds no Money Market Operations release");
  });

  it("finds the Governor's statement with RBI's curly apostrophe", async () => {
    mockFetch({
      "r-2": release(2, "<p>GNPA ratio at 1.52 per cent in September 2026</p>"),
      "q=Governor%E2%80%99s": list(item(2, "Governor’s Statement, December 4, 2026")),
    });
    expect(await run("rbi-gnpa")).toMatchObject({ value: "1.52" });
  });

  it("reads the MPC's projections in each of its wordings", () => {
    const december =
      "Resolution of the Monetary Policy Committee December 2 to 4, 2026 real GDP growth for 2026-27 is projected at 7.5 per cent, Q3 at 7.5 per cent. " +
      "Real GDP growth for Q1:2027-28 is projected at 7.2 per cent. CPI inflation for 2026-27 is projected to be 5.3 per cent with Q3 at 6.3 per cent. Core inflation is projected at 4.3 per cent for 2026-27.";
    expect(parseProjection(december, "gdp")).toMatchObject({ value: "7.5", asOf: "FY2026-27, RBI MPC, December 2 to 4, 2026" });
    expect(parseProjection(december, "cpi").value).toBe("5.3");
    expect(parseProjection("CPI inflation is projected to be 5.2 per cent for 2026-27 with Q2 at 4.9 per cent", "cpi").value).toBe("5.2");
    expect(parseProjection("CPI inflation for 2026-27 is projected to be at 5.1 per cent with Q1 at 4.2 per cent", "cpi").value).toBe("5.1");
    expect(() => parseProjection("Core CPI inflation is projected at 4.3 per cent for 2026-27", "cpi")).toThrow("not found");
  });

  it("reads the GNPA ratio, or nothing when the statement doesn't quote it", () => {
    const text = "improved further (GNPA ratio at 1.52 per cent in September 2026 vis-à-vis 2.05 per cent in September 2025)";
    expect(parseGnpa(text)).toMatchObject({ value: "1.52", asOf: "September 2026, RBI Governor's Statement" });
    expect(parseGnpa("improved GNPA ratios of NBFCs")).toBeNull();
  });

  it("reads total corporate sales growth, not one sector's", () => {
    const q2 =
      "Highlights Sales At aggregate level, sales growth of listed private non-financial companies strengthened further to 21.9 per cent (y-o-y) during Q2:2026-27 from 19.4 per cent in the previous quarter. " +
      "Sales of 1,858 listed private manufacturing companies grew by 25.2 per cent (y-o-y) during Q2:2026-27";
    const q4 = "Highlights Sales At aggregate level, listed private non-financial companies continued to record a double-digit sales growth of 13.9 per cent (y-o-y) during Q4:2025-26";
    expect(parseCorporateSales(q2)).toMatchObject({ value: "21.9", asOf: "Q2 FY2026-27, RBI" });
    expect(parseCorporateSales(q4)).toMatchObject({ value: "13.9", asOf: "Q4 FY2025-26, RBI" });
    expect(() => parseCorporateSales(q2.replace("At aggregate level, ", ""))).toThrow("not found");
  });

  it("shows a current account deficit as negative", () => {
    const text = "India’s current account deficit stood at US$ 19.2 billion (2.0 per cent of GDP) in Q2:2026-27 as compared to US$ 18.8 billion (2.1 per cent of GDP) in Q2:2025-26";
    expect(parseCurrentAccount(text)).toMatchObject({ value: "-2.0", asOf: "Q2 FY2026-27, RBI Balance of Payments" });
    expect(parseCurrentAccount(text.replace("deficit", "surplus")).value).toBe("2.0");
  });

  it("reads the one-year median of the latest survey round", () => {
    const survey =
      "<td>Table 3: Household Inflation Expectations &ndash; Current Perception</td>" +
      table(
        row("Sep-26", "8.9", "0.09", "8.4", "0.13", "10.0", "0.10", "9.9", "0.14", "9.7", "0.12", "10.0", "0.20"),
        row("Nov-26", "9.0", "0.09", "8.4", "0.13", "10.1", "0.10", "10.0", "0.14", "9.8", "0.12", "10.2", "0.21"),
      );
    expect(parseHouseholdExpectations(survey)).toMatchObject({ value: "10.2", asOf: "Nov 2026 survey round, RBI" });
    expect(() => parseHouseholdExpectations("<p>Table 3</p>")).toThrow("not found");
  });

  it("opens the newest survey on RBI's list", async () => {
    const survey = table(row("Table 3: Household Inflation Expectations"), row("Nov-26", ...Array<string>(12).fill("10.2")));
    mockFetch({
      "surveys/s-2": rbiPage("/publications/surveys/s-2", { title: "Survey", sections: [{ widget: "publication_details", data: { description: survey } }] }),
      "/publications/inflation-expectations-survey-households-bi-monthly": rbiPage("/listing/items", {
        items: [1, 2].map((nid) => ({ nid, title: "Survey", slug: `publications/surveys/s-${nid}`, date_iso: `2026-1${nid}-04T17:00:00` })),
      }),
    });
    expect((await run("rbi-household-expectations"))?.value).toBe("10.2");
  });
});

describe("formFields", () => {
  it("collects hidden fields and the choice in each list", () => {
    const html =
      '<input type="hidden" name="a" value="x&quot;y" /><input type="hidden" name="b" /><input type="text" name="c" value="1" />' +
      '<select name="d"><option value="1">1</option><option selected="selected" value="2">2</option></select><select name="e"><option value="9">9</option></select>';
    expect(formFields(html)).toEqual({ a: 'x"y', b: "", d: "2", e: "9" });
  });
});

describe("NSDL", () => {
  const report = (year: number) =>
    `<form><select name="ddl"><option selected="selected" value="2002">2002</option></select></form>Monthly FPI Net Investments (Calendar Year - ${year}) INR Crores` +
    table(
      row("July", "20200", "29212", "-13584", "3033", "166", "61", "22", "-35", "0", "952", "4", "40031"),
      row("September", "-35861", "-5247", "-5049", "-10431", "-2078", "247", "1", "99", "0", "-125", "0", "-58443"),
      row("November", "156489", "4745", "-3921", "7623", "-84", "614", "23", "-3", "0", "78", "-9", "165555"),
      row("December **", "39027", "2162", "-1553", "-3799", "101", "1543", "-33", "-5", "0", "146", "0", "37589"),
    );

  it("reads the total of the last full month, with its sign", async () => {
    const mock = mockFetch({ "ddl=2026": report(2026), "fpi.nsdl.co.in": report(2002) });
    expect(await run("nsdl-fpi", new Date("2026-12-20T00:00:00Z"))).toMatchObject({ value: "+1,65,555", asOf: "NSDL, Nov 2026 (all segments)" });
    expect((await run("nsdl-fpi", new Date("2026-10-06T00:00:00Z")))?.value).toBe("-58,443");
    // January asks for the year before.
    expect((await run("nsdl-fpi", new Date("2027-01-05T00:00:00Z")))?.value).toBe("+37,589");
    expect(mock).toHaveBeenCalledTimes(6);
  });

  it("rejects another year's report and columns that don't add up", async () => {
    mockFetch({ "fpi.nsdl.co.in": report(2002) });
    await expect(run("nsdl-fpi")).rejects.toThrow("did not show 2026");
    mockFetch({ "fpi.nsdl.co.in": report(2026).replace("156489", "56489") });
    await expect(run("nsdl-fpi", new Date("2026-12-20T00:00:00Z"))).rejects.toThrow("don't add up");
  });
});

describe("PIB", () => {
  const list = (ministry: string, ...releases: Array<[number, string]>) =>
    `<select name="ctl00$ContentPlaceHolder1$ddlMinistry"><option value="0">All</option><option selected="selected" value="${ministry}">x</option></select>` +
    releases.map(([id, title]) => `<a href="/PressReleasePage.aspx?PRID=${id}">${title}</a>`).join("");
  const month = (m: number) => `ddlMonth=${m}&`;
  const trade = (name: string) =>
    `Merchandise exports during ${name} 2026 were US$ 42.08 Billion as compared to US$ 37.85 Billion. Merchandise imports during ${name} 2026 were US$ 91.71 Billion as compared to US$ 62.97 Billion.`;
  const tradeTitle = "The cumulative exports (merchandise & services) during April-November 2026-27 are estimated at US$ 645.07 Billion";

  it("reads the trade deficit from last month's releases until this month's is out", async () => {
    mockFetch({
      "PRID=2349456": trade("November"),
      [month(1)]: list("16"),
      [month(12)]: list("16", [2356391, "India’s Electronics Exports Surge"], [2349456, tradeTitle]),
      "allRel.aspx": list("0"),
    });
    expect(await run("pib-trade-deficit", new Date("2027-01-02T00:00:00Z"))).toMatchObject({ value: "49.63", asOf: "November 2026, Commerce Ministry (provisional)" });
  });

  it("fails when exports and imports are for different months, or no release is listed", async () => {
    const mixed = trade("November").replace("imports during November", "imports during October");
    mockFetch({ "PRID=": mixed, "ddlMonth=": list("16", [1, tradeTitle]), "allRel.aspx": list("0") });
    await expect(run("pib-trade-deficit")).rejects.toThrow("different months");
    mockFetch({ "ddlMonth=": list("16"), "allRel.aspx": list("0") });
    await expect(run("pib-trade-deficit")).rejects.toThrow("no monthly trade release");
    mockFetch({ "allRel.aspx": list("0") });
    await expect(run("pib-trade-deficit")).rejects.toThrow("did not accept the filter");
  });

  it("finds this year's sown area whichever columns the report has", async () => {
    const read = async (total: string, title: string) => {
      mockFetch({ "PRID=": `Kharif ${total} Rice`, "ddlMonth=": list("27", [1, title]), "allRel.aspx": list("0") });
      return run("pib-kharif-area", new Date("2026-08-01T00:00:00Z"));
    };
    expect(await read("Grand Total 1104.46 1086.31 1104.00 -17.69", "All India Kharif Area Coverage Stands at 1086.31 Lakh Hectares as on 4 September 2026"))
      .toMatchObject({ value: "1,086.31", asOf: "Agriculture Ministry, 4 September 2026" });
    expect((await read("Total 1104.46 1134.27 531.25 632.69 -101.44 549.36 -18.11", "Progress of area coverage under Kharif crops as on 10.07.2026"))?.value).toBe("531.25");
    await expect(read("Total 1104.46 1086.31 1104.00 -27.69", "Progress of area coverage under Kharif crops as on 10.07.2026")).rejects.toThrow("doesn't add up");
  });

  it("reads the forecast for the country, and refuses two different ones", async () => {
    const title = "Updated Long Range Forecast for the Southwest Monsoon Seasonal Rainfall during June–September, 2026";
    const text = "Posted On: 29 MAY 2026 10:43AM rainfall for the country is likely to be 90% of the Long Period Average (LPA) with a model error of ± 4%. Normal 96 -104% of LPA";
    const read = (body: string) => {
      mockFetch({ "PRID=": body, "ddlMonth=": list("67", [1, title]), "allRel.aspx": list("0") });
      return run("pib-monsoon-forecast", new Date("2026-06-10T00:00:00Z"));
    };
    expect(await read(text)).toMatchObject({ value: "90", asOf: "IMD forecast, 29 May 2026" });
    await expect(read(`${text} 94% of LPA with a model error of 8%`)).rejects.toThrow("more than one");
  });

  it("asks for nothing outside the season", async () => {
    const mock = mockFetch({});
    expect(await run("pib-kharif-area")).toBeNull();
    expect(await run("pib-monsoon-forecast")).toBeNull();
    expect(mock).not.toHaveBeenCalled();
  });
});

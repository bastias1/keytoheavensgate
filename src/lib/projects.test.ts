import assert from "node:assert/strict";
import test from "node:test";
import { PROJECTS } from "../data/projects.ts";
import {
  buildProjectSearch,
  defineProjects,
  readProjectSlugFromSearch,
  resolveProject,
  stepProject,
  stepScreen,
  validateProjects,
} from "./projects.ts";

test("the Projects Page needs a first Project to show by default", () => {
  assert.match(validateProjects([]).join(), /at least one/i);
  assert.throws(() => defineProjects([]), /at least one/i);
});

test("the Projects Page presents Videos, its Desktop companion and Sunwalk in editorial order", () => {
  assert.deepEqual(validateProjects(PROJECTS), []);
  assert.deepEqual(PROJECTS.map(({ order, slug }) => [order, slug]), [
    ["01", "videos"],
    ["02", "desktop"],
    ["03", "sunwalk"],
  ]);
  assert.equal(PROJECTS[1].companionNote?.targetSlug, "videos");
  assert.equal(PROJECTS[1].companionNote?.targetName, PROJECTS[0].name);
});

test("Project slugs must be unique lowercase URL segments", () => {
  const [videos] = PROJECTS;
  assert.throws(() => defineProjects([videos, videos]), /duplicate slug/i);
  for (const slug of ["", "Videos", "two words", "a/b", "a?b", "-leading"]) {
    assert.match(validateProjects([{ ...videos, slug }]).join(), /slug/i, slug);
  }
  assert.deepEqual(validateProjects([{ ...videos, slug: "video-2" }]), []);
});

test("a Project needs readable copy and at least one highlight, technology, link and screen", () => {
  const [videos] = PROJECTS;
  for (const key of ["order", "category", "status", "summary", "name"]) {
    assert.match(validateProjects([{ ...videos, [key]: " " }]).join(), new RegExp(key));
  }
  for (const key of ["highlights", "stack", "links", "screens"]) {
    for (const value of [undefined, [], [" "]]) {
      assert.match(validateProjects([{ ...videos, [key]: value }]).join(), new RegExp(key));
    }
  }
  assert.match(validateProjects([null]).join(), /project\[0\]/);
});

test("a Project link needs a known action, a label and an absolute HTTPS URL", () => {
  const [videos] = PROJECTS;
  const [link] = videos.links;
  for (const href of ["https://", "https://bad host", "http://example.org", "/local", "javascript:alert(1)"]) {
    assert.match(validateProjects([{ ...videos, links: [{ ...link, href }] }]).join(), /https/i, href);
  }
  for (const change of [{ kind: "other" }, { label: " " }, { note: "" }]) {
    assert.match(validateProjects([{ ...videos, links: [{ ...link, ...change }] }]).join(), /links/);
  }
});

test("screens must stay under /projects/ with readable labels, captions and alternative text", () => {
  const [videos] = PROJECTS;
  const [screen] = videos.screens;
  for (const src of [
    "https://example.org/projects/file.webp", "/file.webp", "/projects/", "/projects/../file.webp",
    "/projects/%2e%2e/file.webp", "/projects/folder/../../file.webp",
  ]) {
    assert.match(validateProjects([{ ...videos, screens: [{ ...screen, src }] }]).join(), /src/, src);
  }
  for (const key of ["id", "label", "caption", "alt"]) {
    const screens = [{ ...screen, [key]: " " }];
    assert.match(validateProjects([{ ...videos, screens }]).join(), new RegExp(key));
  }
  assert.match(validateProjects([{ ...videos, screens: [screen, screen] }]).join(), /duplicate.*id/i);
});

test("screen dimensions must be positive integers", () => {
  const [videos] = PROJECTS;
  for (const key of ["width", "height"]) {
    for (const value of [0, -1, 0.5, Infinity, NaN, "800", undefined]) {
      const screens = [{ ...videos.screens[0], [key]: value }];
      assert.match(validateProjects([{ ...videos, screens }]).join(), new RegExp(key));
    }
  }
});

test("a companion must name a different Project in the manifest, even if it appears later", () => {
  const [videos, desktop] = PROJECTS;
  assert.deepEqual(validateProjects([desktop, videos]), []);
  assert.match(validateProjects([desktop]).join(), /targetSlug/);
  for (const change of [{ targetSlug: "desktop" }, { targetName: "Wrong" }, { text: "" }]) {
    const companionNote = { ...desktop.companionNote, ...change };
    assert.match(validateProjects([videos, { ...desktop, companionNote }]).join(), /companionNote/);
  }
});

test("selection falls back to the first Project when the slug is absent or unknown", () => {
  assert.equal(resolveProject(PROJECTS, "desktop"), PROJECTS[1]);
  for (const slug of [null, undefined, "", "unknown", "DESKTOP"]) {
    assert.equal(resolveProject(PROJECTS, slug), PROJECTS[0]);
  }
  assert.equal(resolveProject(PROJECTS.slice(1), null), PROJECTS[1]);
  assert.throws(() => resolveProject([], null), /at least one/i);
});

test("Project navigation wraps by any number of steps from the resolved selection", () => {
  assert.equal(stepProject(PROJECTS, "videos", -1).slug, "sunwalk");
  assert.equal(stepProject(PROJECTS, "sunwalk", 1).slug, "videos");
  assert.equal(stepProject(PROJECTS, "desktop", 0).slug, "desktop");
  assert.equal(stepProject(PROJECTS, "desktop", -5).slug, "sunwalk");
  assert.equal(stepProject(PROJECTS, "sunwalk", 8).slug, "desktop");
  assert.equal(stepProject(PROJECTS, "unknown", 1).slug, "desktop");
  assert.equal(stepProject([PROJECTS[0]], "videos", -1).slug, "videos");
  assert.throws(() => stepProject([], "videos", 1), /at least one/i);
});

test("screen navigation wraps within the selected Project, including single-screen Projects", () => {
  const [videos] = PROJECTS;
  assert.equal(stepScreen(videos, 0, -1), 2);
  assert.equal(stepScreen(videos, 2, 1), 0);
  assert.equal(stepScreen(videos, 2, -7), 1);
  assert.equal(stepScreen(videos, 1, 7), 2);
  assert.equal(stepScreen({ ...videos, screens: videos.screens.slice(0, 1) }, 0, -1), 0);
  assert.throws(() => stepScreen({ ...videos, screens: [] }, 0, 1), /screen/i);
});

test("the first project parameter wins for query strings, URLSearchParams and Next.js records", () => {
  const search = "?other=abc&project=%64esktop&project=sunwalk";
  assert.equal(readProjectSlugFromSearch(search), "desktop");
  assert.equal(readProjectSlugFromSearch(new URLSearchParams(search)), "desktop");
  assert.equal(readProjectSlugFromSearch({ project: ["desktop", "sunwalk"] }), "desktop");
  assert.equal(readProjectSlugFromSearch({ project: "videos" }), "videos");
  assert.equal(readProjectSlugFromSearch("project=sunwalk"), "sunwalk");
  for (const input of ["?project=", "?project=bad%20slug", new URLSearchParams(), {}, { project: [] }]) {
    assert.equal(readProjectSlugFromSearch(input), null);
  }
});

test("Project links contain just one encoded selector and resolve back to the same Project", () => {
  assert.equal(buildProjectSearch("sunwalk"), "?project=sunwalk");
  assert.equal(buildProjectSearch("a&b=x"), "?project=a%26b%3Dx");
  for (const project of PROJECTS) {
    const query = buildProjectSearch(project.slug);
    assert.equal(resolveProject(PROJECTS, readProjectSlugFromSearch(query)), project);
  }
});

test("navigation rejects fractional or non-finite steps instead of losing the selection", () => {
  for (const delta of [NaN, Infinity, 0.5]) {
    assert.throws(() => stepProject(PROJECTS, "videos", delta), RangeError);
    assert.throws(() => stepScreen(PROJECTS[0], 0, delta), RangeError);
  }
});

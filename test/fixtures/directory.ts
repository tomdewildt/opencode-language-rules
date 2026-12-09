import { readdir, readFile } from "node:fs/promises";

import type { DirectoryLister, FileReader } from "../../src/rules.ts";

export const listFiles: DirectoryLister = (directory) => readdir(directory);

export const readText: FileReader = (file) => readFile(file, "utf8");

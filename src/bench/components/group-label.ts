// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright the Vortex contributors

/** Label for readers, separate from the benchmark name used by the API. */
export function groupLabel(name: string): string {
  return name === 'Compression Speed' ? 'compression & decompression speed' : name;
}

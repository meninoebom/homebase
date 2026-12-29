import { describe, expect, it } from "vite-plus/test";
import { folderIsReachable } from "./fs";

function handleWhoseListing(next: () => Promise<IteratorResult<string>>) {
  return { keys: () => ({ next }) } as unknown as FileSystemDirectoryHandle;
}

describe("folderIsReachable", () => {
  it("is true for a folder that can be listed, even an empty one", async () => {
    const empty = handleWhoseListing(async () => ({ done: true, value: undefined }));
    expect(await folderIsReachable(empty)).toBe(true);
  });

  it("is false when the folder was moved, renamed, or deleted", async () => {
    const gone = handleWhoseListing(async () => {
      throw new DOMException("gone", "NotFoundError");
    });
    expect(await folderIsReachable(gone)).toBe(false);
  });

  it("does not mistake another failure for a missing folder", async () => {
    const denied = handleWhoseListing(async () => {
      throw new DOMException("denied", "NotAllowedError");
    });
    await expect(folderIsReachable(denied)).rejects.toThrow("denied");
  });
});

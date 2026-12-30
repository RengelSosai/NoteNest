export default async function api(action, data, onProgress) {
  const multi = data instanceof FormData;
  if (
    multi &&
    onProgress &&
    Array.from(data.values()).some((v) => v instanceof File && v.size)
  ) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/" + action);
      xhr.setRequestHeader("X-NoteNest", "1");
      xhr.responseType = "json";
      onProgress(0);
      xhr.upload.onprogress = (e) =>
        onProgress(
          e.lengthComputable && e.total
            ? Math.floor((100 * e.loaded) / e.total)
            : -1,
        );
      xhr.upload.onload = () => onProgress(100);
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300 && xhr.response)
          resolve(xhr.response);
        else
          reject(
            Error(
              xhr.response?.error ||
                "The upload could not be saved. Check your file and try again.",
            ),
          );
      };
      xhr.onerror = () =>
        reject(
          Error(
            "The upload was interrupted. Check your connection and try again.",
          ),
        );
      xhr.onabort = () => reject(Error("Upload cancelled."));
      xhr.send(data);
    });
  }
  const res = await fetch(
    "/api/" + action,
    data
      ? {
          method: "POST",
          headers: {
            "X-NoteNest": "1",
            ...(!multi && { "Content-Type": "application/json" }),
          },
          body: multi ? data : JSON.stringify(data),
        }
      : {},
  ).catch(error => {
    if (action === "recover" || action === "reset")
      throw Error("Couldn’t reach NoteNest. Check your internet connection and try again.");
    throw error;
  });
  const out = await res.json().catch(()=>null);
  if (!res.ok || !out) throw Error(out?.error || "NoteNest is temporarily unavailable. Please try again.");
  return out;
}

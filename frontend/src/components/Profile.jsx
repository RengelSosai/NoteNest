import React from "react";
function Avatar({ user }) {
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((t) => t[0])
    .join("")
    .toUpperCase();
  return user.photo ? (
    <img className="avatar" alt="" src={user.photo} />
  ) : (
    <span className="avatar" aria-hidden="true">
      {initials}
    </span>
  );
}
function PhotoEditor({ user, send, notify }) {
  async function choose(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (
      file.size > 5242880 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    )
      return notify("Choose a JPG, PNG or WebP up to 5 MB.");
    try {
      const image = await createImageBitmap(file),
        size = Math.min(image.width, image.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 192;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 192, 192);
      ctx.drawImage(
        image,
        (image.width - size) / 2,
        (image.height - size) / 2,
        size,
        size,
        0,
        0,
        192,
        192,
      );
      image.close();
      await send(
        "avatar",
        { photo: canvas.toDataURL("image/jpeg", 0.82) },
        undefined,
        "Profile photo saved.",
      );
    } catch {
      notify("Unable to read this picture. Try another image.");
    }
  }
  return (
    <div className="photoEditor">
      <input
        id="photo"
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={choose}
      />
      <button
        type="button"
        className="portrait"
        title="JPG, PNG or WebP up to 5 MB"
        aria-label={user.photo ? "Change photo" : "Upload photo"}
        onClick={() => document.getElementById("photo").click()}
      >
        <Avatar user={user} />
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="18" cy="18" r="18" fill="currentColor" />
          <g stroke="white" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M9 13h5l2-3h5l2 3h4v12H9Z" />
            <circle cx="18" cy="19" r="3.4" />
          </g>
        </svg>
      </button>
      {user.photo && (
        <button
          type="button"
          className="removePhoto"
          onClick={() =>
            send("avatar", { photo: null }, undefined, "Photo removed.")
          }
        >
          Remove photo
        </button>
      )}
    </div>
  );
}
export { Avatar, PhotoEditor };

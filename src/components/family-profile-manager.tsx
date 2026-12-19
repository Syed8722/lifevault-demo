"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import type { DemoFamilyProfile } from "@/components/demo-types";

const relationships = ["Partner", "Child", "Parent", "Sibling", "Other"];
const maxPhotoSizeBytes = 5 * 1024 * 1024;

export function FamilyProfileManager({
  isDemo,
  showForm,
  onOpenForm,
  onCloseForm,
  onProfilesChanged,
}: {
  isDemo: boolean;
  showForm: boolean;
  onOpenForm: () => void;
  onCloseForm: () => void;
  onProfilesChanged: (profiles: DemoFamilyProfile[]) => void;
}) {
  const [profiles, setProfiles] = useState<DemoFamilyProfile[]>([]);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [draftPhotoUrl, setDraftPhotoUrl] = useState<string | null>(null);
  const [originalPhotoUrl, setOriginalPhotoUrl] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const objectUrls = useRef(new Set<string>());

  useEffect(() => {
    onProfilesChanged(profiles);
  }, [onProfilesChanged, profiles]);

  useEffect(() => () => {
    for (const url of objectUrls.current) {
      URL.revokeObjectURL(url);
    }
    objectUrls.current.clear();
  }, []);

  function revokePhoto(url: string) {
    if (objectUrls.current.delete(url)) {
      URL.revokeObjectURL(url);
    }
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (draftPhotoUrl && draftPhotoUrl !== originalPhotoUrl) {
      revokePhoto(draftPhotoUrl);
    }
    setDraftPhotoUrl(originalPhotoUrl);
    setError("");

    if (!file) {
      return;
    }
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Choose a PNG or JPEG photo.");
      event.target.value = "";
      return;
    }
    if (file.size > maxPhotoSizeBytes) {
      setError("Choose a photo no larger than 5 MiB.");
      event.target.value = "";
      return;
    }

    const url = URL.createObjectURL(file);
    objectUrls.current.add(url);
    setDraftPhotoUrl(url);
  }

  function resetForm() {
    if (draftPhotoUrl && draftPhotoUrl !== originalPhotoUrl) {
      revokePhoto(draftPhotoUrl);
    }
    setName("");
    setRelationship("");
    setDraftPhotoUrl(null);
    setOriginalPhotoUrl(null);
    setEditingId(null);
    setError("");
    onCloseForm();
  }

  function beginEdit(profile: DemoFamilyProfile) {
    setEditingId(profile.id);
    setName(profile.name);
    setRelationship(profile.relationship);
    setDraftPhotoUrl(profile.photoUrl);
    setOriginalPhotoUrl(profile.photoUrl);
    setConfirmDeleteId(null);
    setError("");
    setMessage("");
    onOpenForm();
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Enter a name for this family member.");
      return;
    }
    if (!relationships.includes(relationship)) {
      setError("Choose a relationship.");
      return;
    }

    const existing = profiles.find((profile) => profile.id === editingId);
    const updatedProfile: DemoFamilyProfile = {
      id: existing?.id ?? crypto.randomUUID(),
      name: cleanName,
      relationship,
      photoUrl: draftPhotoUrl,
    };
    const updatedProfiles = existing
      ? profiles.map((profile) => profile.id === existing.id ? updatedProfile : profile)
      : [updatedProfile, ...profiles];

    if (existing?.photoUrl && existing.photoUrl !== draftPhotoUrl) {
      revokePhoto(existing.photoUrl);
    }
    setProfiles(updatedProfiles);
    setMessage(existing ? "Family profile updated." : "Family member added.");
    setName("");
    setRelationship("");
    setDraftPhotoUrl(null);
    setOriginalPhotoUrl(null);
    setEditingId(null);
    setError("");
    onCloseForm();
  }

  function deleteProfile(profile: DemoFamilyProfile) {
    setProfiles((current) => current.filter((item) => item.id !== profile.id));
    if (profile.photoUrl) {
      revokePhoto(profile.photoUrl);
    }
    setConfirmDeleteId(null);
    setMessage(`${profile.name} was removed.`);
  }

  return (
    <div className="space-y-5">
      {isDemo ? (
        <p className="rounded-xl border border-[#e7d9b8] bg-[#fbf6e9] px-4 py-3 text-sm text-[#765f2f]">
          Family profiles and photos stay in browser memory and disappear when you refresh. Use sample photos only.
        </p>
      ) : null}
      <section className="rounded-2xl border border-[#e7ece8] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#718077]">Family profiles</p>
            <h2 className="mt-2 text-xl font-semibold text-[#26372c]">Your household, all in one place</h2>
            <p className="mt-1 text-sm text-[#78857c]">
              {isDemo
                ? "Add a name, relationship, and optional sample photo."
                : "Family profile management is not available in this prototype."}
            </p>
          </div>
          {isDemo ? (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setMessage("");
                onOpenForm();
              }}
              className="h-10 rounded-full bg-[#214d35] px-4 text-sm font-semibold text-white hover:bg-[#193d2a]"
            >
              + Add a family member
            </button>
          ) : null}
        </div>

        {message ? <p role="status" className="mt-4 text-sm text-[#2e6644]">{message}</p> : null}

        {showForm && isDemo ? (
          <form onSubmit={saveProfile} className="mt-5 rounded-xl border border-[#e8ede9] bg-[#fbfcfb] p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="font-semibold text-[#26372c]">
                {editingId ? "Edit family member" : "Add family member"}
              </h3>
              <button type="button" onClick={resetForm} className="text-sm text-[#718077] hover:text-[#214d35]">
                Cancel
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm text-[#536158]">
                Name
                <input
                  required
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Alex Smith"
                  className="h-11 min-w-0 rounded-xl border border-[#dfe7e1] bg-white px-3 text-[#26372c] outline-none focus:border-[#548265]"
                />
              </label>
              <label className="grid gap-1.5 text-sm text-[#536158]">
                Relationship
                <select
                  required
                  value={relationship}
                  onChange={(event) => setRelationship(event.target.value)}
                  className="h-11 min-w-0 rounded-xl border border-[#dfe7e1] bg-white px-3 text-[#26372c] outline-none focus:border-[#548265]"
                >
                  <option value="">Choose relationship</option>
                  {relationships.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm text-[#536158] sm:col-span-2">
                Profile photo (optional · PNG or JPEG · up to 5 MiB)
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handlePhotoChange}
                  className="min-w-0 rounded-xl border border-[#dfe7e1] bg-white px-3 py-2 text-sm text-[#536158] file:mr-3 file:rounded-full file:border-0 file:bg-[#edf3ef] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#214d35]"
                />
              </label>
            </div>
            {draftPhotoUrl ? (
              <div className="mt-4 flex items-center gap-3">
                <Image
                  src={draftPhotoUrl}
                  alt="Selected family profile preview"
                  width={56}
                  height={56}
                  unoptimized
                  className="size-14 rounded-full object-cover"
                />
                <span className="text-xs text-[#718077]">Photo preview</span>
                <button
                  type="button"
                  onClick={() => {
                    if (draftPhotoUrl !== originalPhotoUrl) {
                      revokePhoto(draftPhotoUrl);
                    }
                    setDraftPhotoUrl(null);
                    setOriginalPhotoUrl(null);
                  }}
                  className="text-xs font-semibold text-[#2e6644] hover:underline"
                >
                  Remove photo
                </button>
              </div>
            ) : null}
            {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
            <button
              type="submit"
              className="mt-4 h-10 rounded-full bg-[#214d35] px-4 text-sm font-semibold text-white hover:bg-[#193d2a]"
            >
              {editingId ? "Save changes" : "Add family member"}
            </button>
          </form>
        ) : null}

        {profiles.length ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {profiles.map((profile) => (
              <article key={profile.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-[#edf1ed] p-4">
                {profile.photoUrl ? (
                  <Image
                    src={profile.photoUrl}
                    alt={`${profile.name} profile`}
                    width={48}
                    height={48}
                    unoptimized
                    className="size-12 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#edf3ef] font-semibold text-[#214d35]">
                    {profile.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#34443a]">{profile.name}</p>
                  <p className="mt-1 text-xs text-[#87938a]">{profile.relationship}</p>
                </div>
                {confirmDeleteId === profile.id ? (
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => deleteProfile(profile)}
                      className="rounded-lg bg-red-50 px-2 py-1 text-xs font-semibold text-red-700"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-lg px-2 py-1 text-xs text-[#718077]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => beginEdit(profile)}
                      aria-label={`Edit ${profile.name} profile`}
                      className="rounded-lg px-2 py-1 text-xs font-semibold text-[#2e6644] hover:bg-[#f1f6f2]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(profile.id)}
                      aria-label={`Delete ${profile.name} profile`}
                      className="rounded-lg px-2 py-1 text-xs text-[#87938a] hover:bg-red-50 hover:text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : !showForm ? (
          <p className="mt-5 rounded-xl bg-[#fafbfa] px-4 py-5 text-sm text-[#87938a]">
            {isDemo ? "No family profiles yet. Add a family member to get started." : "No profiles have been added."}
          </p>
        ) : null}
      </section>
    </div>
  );
}

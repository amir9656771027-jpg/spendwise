export async function saveCloudData(data: unknown, expectedUpdatedAt: string | null) {
const response = await fetch("/api/cloud-sync", {
method: "PUT",
credentials: "same-origin",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({ data, expectedUpdatedAt }),
});
const result = await response.json();
if (response.status === 409) {
const error = new Error(result.error || "Cloud conflict.");
Object.assign(error, { code: 409, updatedAt: result.updatedAt ?? null });
throw error;
}
if (!response.ok) {
throw new Error(result.error || "Cloud save failed.");
}
return result as { ok: true; updatedAt: string };
}
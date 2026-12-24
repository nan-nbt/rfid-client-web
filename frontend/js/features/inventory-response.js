export function getInventoryTags(result) {
  if (!Array.isArray(result?.data)) throw new Error('Inventory response did not contain a tag list.');
  return result.data;
}

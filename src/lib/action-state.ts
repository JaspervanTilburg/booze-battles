export type ActionState = { error?: string; ok?: string };

/** Messages raised by our own database functions are safe to show; anything else is logged and hidden. */
export function dbError(context: string, error: { code?: string; message: string }): ActionState {
  if (error.code === "P0001") return { error: error.message };
  console.error(`${context} failed`, error);
  return { error: "Something went wrong, try again" };
}

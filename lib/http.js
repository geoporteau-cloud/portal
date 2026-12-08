import { connectDB } from "./db";

/* Wraps a route handler: connects to the database and turns thrown errors into JSON. */
export function route(handler) {
  return async (req, ctx) => {
    try {
      await connectDB();
      return await handler(req, ctx);
    } catch (e) {
      if (e?.name === "ZodError") {
        return Response.json({ error: e.issues?.[0]?.message || "Invalid input." }, { status: 400 });
      }
      console.error(e);
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

export const bad = (msg, status = 400) => Response.json({ error: msg }, { status });

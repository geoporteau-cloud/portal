import mongoose, { Schema } from "mongoose";

const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);

/* ---------- Users and roles ---------- */
export const ROLES = ["candidate", "consultant", "admin"];

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, default: "candidate", index: true },
    memberId: { type: String, unique: true, sparse: true }, // GIC-PK-10482 for candidates
    emailVerified: { type: Boolean, default: false },
    verifyTokenHash: String,
    resetTokenHash: String,
    resetExpires: Date,
  },
  { timestamps: true }
);
export const User = model("User", UserSchema);

/* Sequential member IDs: GIC-PK-10001, GIC-PK-10002 ... */
const CounterSchema = new Schema({ _id: String, seq: Number });
export const Counter = model("Counter", CounterSchema);

export async function nextMemberId(countryCode = "PK") {
  const c = await Counter.findByIdAndUpdate(
    `member-${countryCode}`,
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return `GIC-${countryCode}-${10000 + c.seq}`;
}

/* ---------- Candidate profile ---------- */
export const VERIFY_STATUS = ["Pending", "Verified", "Query raised", "Rejected"];

const AcademicSchema = new Schema(
  {
    stage: String, // "Year 10 / 12", "BE Civil", "IELTS Academic", "PEC registration"
    institution: String,
    result: String,
    status: { type: String, enum: VERIFY_STATUS, default: "Pending" },
  },
  { _id: true }
);

const CandidateProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", unique: true, required: true },
    discipline: String,
    targetCountry: String,
    university: String,
    graduationYear: Number,
    experience: String,
    phone: String,
    academics: [AcademicSchema],
    integrity: { type: String, enum: ["Clear", "Hold", "Flagged"], default: "Clear" },
    // Filled in Phase 2 by the AI engine and consultant scorecard
    rawScore: { type: Number, default: null },
    verifiedScore: { type: Number, default: null },
  },
  { timestamps: true }
);
export const CandidateProfile = model("CandidateProfile", CandidateProfileSchema);

/* ---------- Documents ---------- */
const DocumentSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", index: true, required: true },
    label: { type: String, required: true }, // "Degree transcript"
    fileName: String,
    mimeType: String,
    size: Number,
    storageKey: String, // path in storage (local disk now, S3/R2 later)
    status: { type: String, enum: ["Uploaded", "Parsed", "Rejected"], default: "Uploaded" },
  },
  { timestamps: true }
);
export const Doc = model("Document", DocumentSchema);

/* ---------- Consultants ---------- */
const SlotSchema = new Schema({ start: Date, minutes: { type: Number, enum: [30, 60] }, booked: { type: Boolean, default: false } });

const ConsultantProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", unique: true, required: true },
    title: String, // "Dr", "CPEng"
    credential: String, // "CPEng", "CEng", "P.Eng", "PE"
    city: String,
    country: String,
    timeZone: { type: String, default: "Australia/Melbourne" },
    discipline: String,
    years: Number,
    bio: String,
    fee60: { type: Number, default: 100 }, // USD
    fee30: { type: Number, default: 50 },
    rating: { type: Number, default: null },
    sessions: { type: Number, default: 0 },
    status: { type: String, enum: ["Verifying", "Calibrated", "Watch", "Recalibrate"], default: "Verifying" },
    listed: { type: Boolean, default: true },
    slots: [SlotSchema],
  },
  { timestamps: true }
);
export const ConsultantProfile = model("ConsultantProfile", ConsultantProfileSchema);

/* ---------- Bookings ---------- */
const BookingSchema = new Schema(
  {
    candidate: { type: Schema.Types.ObjectId, ref: "User", index: true, required: true },
    consultant: { type: Schema.Types.ObjectId, ref: "User", index: true, required: true },
    slotId: Schema.Types.ObjectId,
    start: Date,
    minutes: Number,
    feeUSD: Number,
    status: { type: String, enum: ["Pending payment", "Confirmed", "Completed", "Cancelled"], default: "Confirmed" },
    paymentRef: String, // filled when the payment gateway is connected
  },
  { timestamps: true }
);
export const Booking = model("Booking", BookingSchema);

/* ---------- Messages ---------- */
const MessageSchema = new Schema(
  {
    from: { type: Schema.Types.ObjectId, ref: "User", index: true },
    to: { type: Schema.Types.ObjectId, ref: "User", index: true, required: true },
    fromLabel: String, // "GIC Assist", "GIC Support" for system messages
    body: { type: String, required: true, maxlength: 4000 },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const Message = model("Message", MessageSchema);

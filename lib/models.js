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
    // Phase 2. domains: { technical|english|experience|credentials: { score (1-5), note, updatedAt } }
    aiConsentAt: Date, // candidate agreed to AI processing of their documents and answers
    domains: { type: Schema.Types.Mixed, default: {} },
    review: Schema.Types.Mixed, // latest AI profile review: { ranAt, cvSummary, missing[] }
    rawScore: { type: Number, default: null }, // AI score /100, from the four AI domains
    consultantScore: { type: Number, default: null }, // /100, from the latest scorecard
    verifiedScore: { type: Number, default: null }, // 0.4 x raw + 0.6 x consultant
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
    status: { type: String, enum: ["Uploaded", "Parsed", "Flagged", "Rejected"], default: "Uploaded" },
    // Phase 2: result of the AI document check. Flags are for human review, never an accusation.
    aiCheck: { type: Schema.Types.Mixed, default: null },
    aiChecks: { type: Number, default: 0 },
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


/* ---------- Phase 2: assessment ---------- */
const EnglishAttemptSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", index: true, required: true },
    prompt: String,
    text: { type: String, maxlength: 6000 },
    wordCount: Number,
    scores: Schema.Types.Mixed, // { task, coherence, vocabulary, grammar } each 1-5
    band: Number, // IELTS-style estimate, 0-9, indicative only
    score: Number, // 1-5 domain score
    feedback: Schema.Types.Mixed,
  },
  { timestamps: true }
);
export const EnglishAttempt = model("EnglishAttempt", EnglishAttemptSchema);

const TestItemSchema = new Schema({
  topic: String,
  difficulty: Number, // 1 (foundation) to 5 (senior)
  question: String,
  options: [String],
  correctIndex: Number, // never sent to the browser
  explanation: String,
  answeredIndex: Number,
  correct: Boolean,
  answeredAt: Date,
});
const TechnicalTestSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", index: true, required: true },
    discipline: String,
    status: { type: String, enum: ["active", "completed"], default: "active" },
    items: [TestItemSchema],
    ability: Number,
    score: Number, // 1-5 domain score
    completedAt: Date,
  },
  { timestamps: true }
);
export const TechnicalTest = model("TechnicalTest", TechnicalTestSchema);

const ScorecardSchema = new Schema(
  {
    booking: { type: Schema.Types.ObjectId, ref: "Booking", unique: true, required: true },
    candidate: { type: Schema.Types.ObjectId, ref: "User", index: true, required: true },
    consultant: { type: Schema.Types.ObjectId, ref: "User", index: true, required: true },
    scores: Schema.Types.Mixed, // six 1-5 scores
    total: Number, // /100
    strengths: { type: String, maxlength: 2000 },
    gaps: { type: String, maxlength: 2000 },
    notes: { type: String, maxlength: 4000 }, // private to GIC and the consultant
    submittedAt: Date,
  },
  { timestamps: true }
);
export const Scorecard = model("Scorecard", ScorecardSchema);

const TrainingPlanSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", index: true, required: true },
    provisional: Boolean, // built from the AI score only, before the verified score
    band: String,
    basis: Schema.Types.Mixed, // scores the plan was built from
    content: Schema.Types.Mixed,
  },
  { timestamps: true }
);
export const TrainingPlan = model("TrainingPlan", TrainingPlanSchema);

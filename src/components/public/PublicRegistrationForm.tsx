"use client";

import { useEffect, useState, useRef, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  AlertCircle,
  Loader2,
  User,
  Phone,
  Mail,
  Calendar,
  FileText,
  Rocket,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  isValidEmail,
  normalizeIndonesianPhone,
  PHONE_RULE_MESSAGE,
} from "@/lib/domain/public-validation";
import {
  resolveRegistrationReturn,
  type RegistrationSuccessRecord,
} from "@/components/public/registration-return";

// ============================================================================
// Types
// ============================================================================

interface RegistrationFormData {
  parentFullName: string;
  parentPhone: string;
  parentEmail: string;
  preferredContact: "phone" | "email" | "whatsapp" | "";
  childFullName: string;
  childDateOfBirth: string;
  classPreference: string;
  preferredDay: string;
  notes: string;
}

const INITIAL_DATA: RegistrationFormData = {
  parentFullName: "",
  parentPhone: "",
  parentEmail: "",
  preferredContact: "",
  childFullName: "",
  childDateOfBirth: "",
  classPreference: "",
  preferredDay: "",
  notes: "",
};

const FIELD_IDS: Record<keyof RegistrationFormData, string> = {
  parentFullName: "parent-name",
  parentPhone: "parent-phone",
  parentEmail: "parent-email",
  preferredContact: "preferred-contact",
  childFullName: "child-name",
  childDateOfBirth: "child-dob",
  classPreference: "class-pref",
  preferredDay: "preferred-day",
  notes: "notes",
};

type Step = 1 | 2 | 3 | "success";
type SubmitState = "idle" | "submitting" | "error";

// ============================================================================
// Component
// ============================================================================

interface PublicRegistrationFormProps {
  academyId: string;

  onBack: () => void;
  /** Opens the status view with this reference filled in. */
  onCheckStatus: (applicationId: string) => void;
  /** True when the URL carries the sent marker (`terkirim=1`), set after a submit. */
  terkirim?: boolean;
  /** Called after a successful submit, so the caller can add the sent marker to the URL. */
  onSubmitted?: () => void;
}

// Typed data and the success reference are kept in sessionStorage so a refresh
// does not wipe them. Typed data is removed after a successful submit.
const DRAFT_KEY = "ak-pendaftaran-draft";
const SUCCESS_KEY = "ak-pendaftaran-terkirim";

type SuccessRecord = RegistrationSuccessRecord;

function readStoredJson<T>(key: string): T | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeStoredJson(key: string, value: unknown | null) {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode, quota). The form still works.
  }
}

const subscribeNothing = () => () => {};
const returnTrue = () => true;
const returnFalse = () => false;

export function PublicRegistrationForm(props: PublicRegistrationFormProps) {
  // False during SSR and hydration, true afterwards. The inner flow remounts
  // once on the client, so restored data never causes a hydration mismatch.
  const isClient = useSyncExternalStore(subscribeNothing, returnTrue, returnFalse);
  // The success screen shows only after a submit in this session (the URL
  // marker) and only with a stored record. In every other case the stored
  // record is cleared, so the register view starts blank.
  const returned = isClient
    ? resolveRegistrationReturn({
        terkirim: props.terkirim ?? false,
        stored: readStoredJson<unknown>(SUCCESS_KEY),
      })
    : null;
  const showsSaved = Boolean(returned?.success);
  useEffect(() => {
    if (isClient && !showsSaved) writeStoredJson(SUCCESS_KEY, null);
  }, [isClient, showsSaved]);
  const restored = isClient
    ? {
        data: readStoredJson<RegistrationFormData>(DRAFT_KEY),
        success: returned?.success ?? null,
      }
    : null;
  return <RegistrationFlow key={isClient ? "client" : "server"} {...props} restored={restored} />;
}

function RegistrationFlow({
  academyId,
  onBack,
  onCheckStatus,
  onSubmitted,
  restored,
}: PublicRegistrationFormProps & {
  restored: { data: RegistrationFormData | null; success: SuccessRecord | null } | null;
}) {
  const [step, setStep] = useState<Step>(restored?.success ? "success" : 1);
  const [data, setData] = useState<RegistrationFormData>(restored?.data ?? INITIAL_DATA);
  const [errors, setErrors] = useState<Partial<Record<keyof RegistrationFormData, string>>>({});
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState<SuccessRecord | null>(restored?.success ?? null);
  const [copyStatus, setCopyStatus] = useState<string>("");
  // Idempotency key tied to the exact body it was created for. A changed body
  // gets a new key, so a corrected form is never stuck on a 409 from an old key.
  const submissionRef = useRef<{ key: string; fingerprint: string } | null>(null);

  const update = (field: keyof RegistrationFormData, value: string) => {
    const next = { ...data, [field]: value };
    setData(next);
    writeStoredJson(DRAFT_KEY, next);
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const leaveSuccess = () => {
    writeStoredJson(SUCCESS_KEY, null);
    onBack();
  };

  const copyReference = async () => {
    if (!success) return;
    try {
      await navigator.clipboard.writeText(success.applicationId);
      setCopyStatus("Nomor disalin");
    } catch {
      setCopyStatus("Nomor tidak dapat disalin otomatis. Salin secara manual.");
    }
  };

  /** Sets the field errors and moves focus to the first invalid input. */
  const applyErrors = (e: Partial<Record<keyof RegistrationFormData, string>>, order: (keyof RegistrationFormData)[]) => {
    setErrors(e);
    const first = order.find((field) => e[field]);
    if (first) document.getElementById(FIELD_IDS[first])?.focus();
    return Object.keys(e).length === 0;
  };

  const validateStep1 = (): boolean => {
    const e: Partial<Record<keyof RegistrationFormData, string>> = {};
    const name = data.parentFullName.trim();
    if (!name) e.parentFullName = "Nama orang tua wajib diisi.";
    else if (name.length > 200) e.parentFullName = "Nama orang tua maksimal 200 karakter.";
    const phone = data.parentPhone.trim();
    if (!phone) e.parentPhone = "Nomor telepon wajib diisi.";
    else if (normalizeIndonesianPhone(phone) === null) e.parentPhone = `Nomor telepon ${PHONE_RULE_MESSAGE}`;
    if (data.parentEmail.trim() && !isValidEmail(data.parentEmail.trim())) {
      e.parentEmail = "Email harus berupa alamat email yang valid.";
    }
    return applyErrors(e, ["parentFullName", "parentPhone", "parentEmail"]);
  };

  const validateStep2 = (): boolean => {
    const e: Partial<Record<keyof RegistrationFormData, string>> = {};
    const name = data.childFullName.trim();
    if (!name) e.childFullName = "Nama anak wajib diisi.";
    else if (name.length > 200) e.childFullName = "Nama anak maksimal 200 karakter.";
    return applyErrors(e, ["childFullName"]);
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) setStep(3);
  };

  const handleBack = () => {
    if (step === 3) setStep(2);
    else if (step === 2) setStep(1);
  };

  const handleSubmit = async () => {
    setSubmitState("submitting");
    setSubmitError(null);
    try {
      const body: Record<string, unknown> = {
        academyId,
        parentFullName: data.parentFullName.trim(),
        parentPhone: data.parentPhone.trim(),
        childFullName: data.childFullName.trim(),
      };
      if (data.parentEmail.trim()) body.parentEmail = data.parentEmail.trim();
      if (data.preferredContact) body.preferredContact = data.preferredContact;
      if (data.childDateOfBirth) body.childDateOfBirth = data.childDateOfBirth;
      if (data.classPreference.trim()) body.classPreference = data.classPreference.trim();
      if (data.preferredDay.trim()) body.preferredDay = data.preferredDay.trim();
      if (data.notes.trim()) body.notes = data.notes.trim();

      // Same data keeps the same key (a lost response can be replayed safely).
      // Changed data gets a new key.
      const fingerprint = JSON.stringify(body);
      if (!submissionRef.current || submissionRef.current.fingerprint !== fingerprint) {
        submissionRef.current = { key: crypto.randomUUID(), fingerprint };
      }
      body.idempotencyKey = submissionRef.current.key;

      const res = await fetch("/api/public/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.ok || res.status === 201) {
        const json = (await res.json()) as { applicationId: string };
        const record: SuccessRecord = {
          applicationId: json.applicationId,
          parentFirstName: data.parentFullName.trim().split(/\s+/)[0] ?? "",
          childFullName: data.childFullName.trim(),
        };
        // The typed data is no longer needed. The reference stays until the
        // visitor leaves the success screen.
        writeStoredJson(DRAFT_KEY, null);
        writeStoredJson(SUCCESS_KEY, record);
        setSuccess(record);
        setStep("success");
        onSubmitted?.();
        return;
      }

      const errData = (await res.json().catch(() => ({}))) as { error?: { message?: string; detail?: string } };
      if (res.status === 422) {
        setSubmitError(errData.error?.detail ?? errData.error?.message ?? "Periksa kembali data yang Anda isi.");
      } else {
        setSubmitError(errData.error?.message ?? "Pendaftaran belum dapat dikirim. Coba lagi beberapa saat.");
      }
      setSubmitState("error");
    } catch {
      setSubmitError("Koneksi terputus. Periksa jaringan Anda, lalu coba lagi.");
      setSubmitState("error");
    } finally {
      if (step !== "success") setSubmitState("idle");
    }
  };

  // ===== Success state =====
  if (step === "success" && success) {
    return (
      <div className="bg-background">
        <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
          <Card className="border-emerald-200 dark:border-emerald-900">
            <CardContent className="p-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950">
                <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" aria-hidden />
              </div>
              <h2 className="mt-4 text-xl font-bold">Pendaftaran Terkirim!</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Terima kasih, {success.parentFirstName}. Kami telah menerima pendaftaran untuk{" "}
                <span className="font-medium text-foreground">{success.childFullName}</span>.
              </p>
              <p className="mt-2 text-sm text-muted-foreground">Akademi akan meninjau pendaftaran ini.</p>
              <div className="mt-4 rounded-lg bg-muted/50 p-3 text-left">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Nomor Referensi
                </p>
                <p className="mt-1 break-all font-mono text-xs text-foreground">{success.applicationId}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={copyReference}
                  aria-label="Salin nomor referensi"
                  className="mt-3 h-11 w-full"
                >
                  Salin
                </Button>
                <p role="status" className="mt-2 min-h-5 text-xs text-muted-foreground">
                  {copyStatus}
                </p>
              </div>
              <div className="mt-6 flex flex-col gap-3">
                <Button type="button" className="h-11 w-full" onClick={() => onCheckStatus(success.applicationId)}>
                  Cek Status Pendaftaran
                </Button>
                <Button variant="outline" className="h-11 w-full gap-2" onClick={leaveSuccess}>
                  <ArrowLeft className="h-4 w-4" aria-hidden /> Kembali ke Halaman Akademi
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const steps = [
    { num: 1, label: "Orang Tua/Wali", icon: User },
    { num: 2, label: "Anak", icon: Calendar },
    { num: 3, label: "Preferensi", icon: FileText },
  ];

  return (
    <div className="bg-background">
      {/* ===== Progress Steps ===== */}
      <div className="mx-auto max-w-2xl px-4 pt-8 sm:px-6">
        <div className="flex items-center justify-center gap-2 sm:gap-4">
          {steps.map((s, i) => {
            const Icon = s.icon;
            const isActive = step === s.num;
            const isComplete = typeof step === "number" && step > s.num;
            return (
              <div key={s.num} className="flex items-center">
                <div className="flex flex-col items-center gap-1">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : isComplete
                          ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isComplete ? <Check className="h-5 w-5" aria-hidden /> : <Icon className="h-5 w-5" aria-hidden />}
                  </div>
                  <span className={`text-xs ${isActive ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                    {s.label}
                  </span>
                </div>
                {i < steps.length - 1 && (
                  <div className={`mx-2 h-px w-8 sm:w-16 ${isComplete ? "bg-emerald-300 dark:bg-emerald-800" : "bg-muted"}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ===== Form ===== */}
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold leading-none tracking-tight">
              {step === 1 && "Informasi Orang Tua/Wali"}
              {step === 2 && "Informasi Anak"}
              {step === 3 && "Preferensi Kelas"}
            </h2>
            <CardDescription>
              {step === 1 && "Beritahu kami tentang diri Anda agar kami dapat menghubungi Anda."}
              {step === 2 && "Beritahu kami tentang anak Anda yang ingin bergabung."}
              {step === 3 && "Bantu kami mencocokkan anak Anda dengan kelas yang tepat."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Step 1: Parent */}
            {step === 1 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="parent-name">
                    Nama Lengkap <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input
                      id="parent-name"
                      value={data.parentFullName}
                      onChange={(e) => update("parentFullName", e.target.value)}
                      placeholder="mis. Budi Santoso"
                      autoComplete="name"
                      className="h-11 pl-9 text-base"
                      aria-invalid={!!errors.parentFullName}
                      aria-describedby={errors.parentFullName ? "parent-name-error" : undefined}
                    />
                  </div>
                  {errors.parentFullName && (
                    <p id="parent-name-error" className="text-xs text-destructive">{errors.parentFullName}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="parent-phone">
                    Nomor Telepon <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input
                      id="parent-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={data.parentPhone}
                      onChange={(e) => update("parentPhone", e.target.value)}
                      placeholder="+62 812 3456 7890"
                      className="h-11 pl-9 text-base"
                      aria-invalid={!!errors.parentPhone}
                      aria-describedby={errors.parentPhone ? "parent-phone-error" : undefined}
                    />
                  </div>
                  {errors.parentPhone && (
                    <p id="parent-phone-error" className="text-xs text-destructive">{errors.parentPhone}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="parent-email">Email (opsional)</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input
                      id="parent-email"
                      type="email"
                      autoComplete="email"
                      value={data.parentEmail}
                      onChange={(e) => update("parentEmail", e.target.value)}
                      placeholder="orangtua@contoh.com"
                      className="h-11 pl-9 text-base"
                      aria-invalid={!!errors.parentEmail}
                      aria-describedby={errors.parentEmail ? "parent-email-error" : undefined}
                    />
                  </div>
                  {errors.parentEmail && (
                    <p id="parent-email-error" className="text-xs text-destructive">{errors.parentEmail}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="preferred-contact">Metode Kontak yang Disukai</Label>
                  <Select
                    value={data.preferredContact}
                    onValueChange={(v) => update("preferredContact", v)}
                  >
                    <SelectTrigger id="preferred-contact" className="h-11 w-full">
                      <SelectValue placeholder="Pilih…" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="phone">Telepon</SelectItem>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {/* Step 2: Child */}
            {step === 2 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="child-name">
                    Nama Lengkap Anak <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="child-name"
                    value={data.childFullName}
                    onChange={(e) => update("childFullName", e.target.value)}
                    placeholder="mis. Andi Santoso"
                    autoComplete="off"
                    className="h-11 text-base"
                    aria-invalid={!!errors.childFullName}
                    aria-describedby={errors.childFullName ? "child-name-error" : undefined}
                  />
                  {errors.childFullName && (
                    <p id="child-name-error" className="text-xs text-destructive">{errors.childFullName}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="child-dob">Tanggal Lahir (opsional)</Label>
                  <Input
                    id="child-dob"
                    type="date"
                    className="h-11 text-base"
                    value={data.childDateOfBirth}
                    onChange={(e) => update("childDateOfBirth", e.target.value)}
                    max={new Date().toISOString().split("T")[0]}
                  />
                  <p className="text-xs text-muted-foreground">Membantu kami menempatkan anak di kelompok usia yang tepat.</p>
                </div>
              </>
            )}

            {/* Step 3: Preferences */}
            {step === 3 && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="class-pref">Kelas yang Diinginkan (opsional)</Label>
                  <Input
                    id="class-pref"
                    className="h-11 text-base"
                    value={data.classPreference}
                    onChange={(e) => update("classPreference", e.target.value)}
                    placeholder="mis. Semangat, Membara"
                  />
                  <p className="text-xs text-muted-foreground">Kosongkan jika tidak yakin — kami dapat membantu memilih.</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="preferred-day">Hari Latihan yang Diinginkan (opsional)</Label>
                  <Select
                    value={data.preferredDay}
                    onValueChange={(v) => update("preferredDay", v === "none" ? "" : v)}
                  >
                    <SelectTrigger id="preferred-day" className="h-11 w-full">
                      <SelectValue placeholder="Pilih…" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Tidak ada preferensi</SelectItem>
                      <SelectItem value="Sunday">Minggu</SelectItem>
                      <SelectItem value="Monday">Senin</SelectItem>
                      <SelectItem value="Tuesday">Selasa</SelectItem>
                      <SelectItem value="Wednesday">Rabu</SelectItem>
                      <SelectItem value="Thursday">Kamis</SelectItem>
                      <SelectItem value="Friday">Jumat</SelectItem>
                      <SelectItem value="Saturday">Sabtu</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">Catatan Tambahan (opsional)</Label>
                  <Textarea
                    id="notes"
                    value={data.notes}
                    onChange={(e) => update("notes", e.target.value)}
                    placeholder="Permintaan khusus, kondisi medis, atau pertanyaan?"
                    rows={3}
                  />
                </div>
              </>
            )}

            {/* Submit error */}
            {submitError && (
              <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3">
                <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" aria-hidden />
                <p className="text-sm text-destructive">{submitError}</p>
              </div>
            )}

            {/* Navigation buttons */}
            <div className="flex items-center justify-between border-t pt-4">
              {typeof step === "number" && step > 1 ? (
                <Button variant="outline" onClick={handleBack} className="h-11 gap-2">
                  <ArrowLeft className="h-4 w-4" aria-hidden /> Kembali
                </Button>
              ) : (
                <Button variant="ghost" onClick={onBack} className="h-11 gap-2">Batal</Button>
              )}
              {typeof step === "number" && step < 3 ? (
                <Button onClick={handleNext} className="h-11 gap-2 bg-[#c8e600] font-bold text-[#08251a] hover:bg-[#d9f528]">
                  Lanjut <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  disabled={submitState === "submitting"}
                  className="h-11 gap-2 bg-[#c8e600] font-bold text-[#08251a] hover:bg-[#d9f528]"
                >
                  {submitState === "submitting" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Mengirim…
                    </>
                  ) : (
                    <>
                      <Rocket className="h-4 w-4" aria-hidden /> Kirim Pendaftaran
                    </>
                  )}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Trust indicators */}
        <p className="mt-4 text-center text-xs text-muted-foreground">
          🔒 Data Anda aman. Kami hanya menggunakannya untuk memproses pendaftaran Anda.
        </p>
      </div>
    </div>
  );
}

import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";

import AdminSidebar from "../../components/layout/AdminSidebar";
import AdminHeader from "../../components/layout/AdminHeader";
import { createMealPlan } from "../../services/mealPlanService";
import useSaveNavigation from "../../utils/useSaveNavigation";

const inputClass =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5! py-2.5! text-base text-slate-900 outline-none transition-colors focus:border-[#063d54] focus:ring-4 focus:ring-[#063d54]/10 sm:text-sm";
const labelClass = "mb-2! block text-sm font-semibold text-slate-800";
const defaultCodes = ["RO", "BB", "HB", "FB", "AI"];

export function MealPlanForm({ mealPlan, onSave }) {
  const finishSave = useSaveNavigation();
  const [code, setCode] = useState(mealPlan?.code ?? "");
  const [name, setName] = useState(mealPlan?.name ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fixedCode = defaultCodes.includes(mealPlan?.code);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      setSaving(true);
      await onSave({ code: code.trim(), name: name.trim() });
      finishSave("/admin/meal-plans", mealPlan ? "Meal plan updated." : "Meal plan created.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save meal plan. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid min-w-0 gap-4 sm:gap-5">
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
          <div>
            <label htmlFor="meal-plan-code" className={labelClass}>Code <span aria-hidden="true" className="text-red-700">*</span></label>
            <input id="meal-plan-code" type="text" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className={inputClass} readOnly={fixedCode} aria-describedby={fixedCode ? "meal-plan-code-help" : undefined} required />
            {fixedCode && <p id="meal-plan-code-help" className="mt-1! text-sm text-slate-600">Default codes are fixed.</p>}
          </div>
          <div>
            <label htmlFor="meal-plan-name" className={labelClass}>Meal Plan Name <span aria-hidden="true" className="text-red-700">*</span></label>
            <input id="meal-plan-name" type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} required />
          </div>
        </div>
      </section>

      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <Link to="/admin/meal-plans" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4! py-2.5! text-sm font-semibold text-[#063d54] hover:bg-[#E9F6F9]">
          Cancel
        </Link>
        <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#063d54] px-4! py-2.5! text-sm font-semibold text-white hover:bg-[#0d546a] disabled:opacity-60">
          <Save size={17} aria-hidden="true" />
          {saving ? "Saving..." : mealPlan ? "Save Changes" : "Save Meal Plan"}
        </button>
      </div>
    </form>
  );
}

export function MealPlanPage({ title, children }) {
  return (
    <div className="min-h-dvh bg-[#f3f7f9] lg:flex">
      <AdminSidebar dashboard />
      <div className="min-w-0 flex-1">
        <AdminHeader dashboard />
        <main className="mx-auto! grid w-full max-w-5xl gap-5 px-4! py-5! sm:gap-6 sm:px-6! sm:py-8! lg:px-8!">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <h2 className="text-2xl font-bold tracking-tight text-[#063d54] sm:text-3xl">{title}</h2>
            <Link to="/admin/meal-plans" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4! py-2.5! text-sm font-semibold text-[#063d54] hover:bg-[#E9F6F9]">
              <ArrowLeft size={17} aria-hidden="true" />
              Back to Meal Plans
            </Link>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

function AddMealPlan() {
  return (
    <MealPlanPage title="Add Meal Plan">
      <MealPlanForm onSave={createMealPlan} />
    </MealPlanPage>
  );
}

export default AddMealPlan;

"use client"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { AcademicContext, PersonalContext } from "@/lib/types"

interface AcademicContextFormProps {
  value: AcademicContext
  onChange: (value: AcademicContext) => void
}

export function AcademicContextForm({ value, onChange }: AcademicContextFormProps) {
  return (
    <div className="flex flex-col gap-8">
      {/* Problem Type */}
      <div className="flex flex-col gap-3">
        <Label className="text-base font-semibold text-foreground">
          Quel type de probleme rencontrez-vous principalement ?
        </Label>
        <RadioGroup
          value={value.problemType}
          onValueChange={(v) => onChange({ ...value, problemType: v })}
          className="grid gap-3"
        >
          {[
            { value: "examens", label: "Examens / Evaluations" },
            { value: "projet", label: "Projets / Rendus" },
            { value: "solitude", label: "Solitude / Isolement" },
            { value: "surcharge", label: "Surcharge de travail" },
          ].map((opt) => (
            <label
              key={opt.value}
              className="flex cursor-pointer items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-secondary [&:has([data-state=checked])]:border-primary [&:has([data-state=checked])]:bg-primary/5"
            >
              <RadioGroupItem value={opt.value} />
              <span className="text-sm font-medium text-card-foreground">{opt.label}</span>
            </label>
          ))}
        </RadioGroup>
      </div>

      {/* Deadline */}
      <div className="flex flex-col gap-3">
        <Label className="text-base font-semibold text-foreground">
          Avez-vous une echeance proche (moins de 7 jours) ?
        </Label>
        <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
          <Switch
            checked={value.deadlineClose}
            onCheckedChange={(v) => onChange({ ...value, deadlineClose: v })}
            id="deadline"
          />
          <Label htmlFor="deadline" className="cursor-pointer text-sm text-card-foreground">
            {value.deadlineClose ? "Oui, j'ai une deadline proche" : "Non, pas de deadline imminente"}
          </Label>
        </div>
      </div>

      {/* Free time */}
      <div className="flex flex-col gap-3">
        <Label className="text-base font-semibold text-foreground">
          Combien de temps libre avez-vous par semaine ?
        </Label>
        <Select
          value={value.freeTimePerWeek}
          onValueChange={(v) => onChange({ ...value, freeTimePerWeek: v })}
        >
          <SelectTrigger className="bg-card">
            <SelectValue placeholder="Choisissez une option" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="moins-5h">Moins de 5 heures</SelectItem>
            <SelectItem value="5-10h">Entre 5 et 10 heures</SelectItem>
            <SelectItem value="10-20h">Entre 10 et 20 heures</SelectItem>
            <SelectItem value="plus-20h">Plus de 20 heures</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}

interface PersonalContextFormProps {
  value: PersonalContext
  onChange: (value: PersonalContext) => void
}

export function PersonalContextForm({ value, onChange }: PersonalContextFormProps) {
  const fields = [
    {
      key: "hasCloseFriends" as const,
      question: "Avez-vous des amis proches sur qui compter ?",
      yesLabel: "Oui, j'ai des amis proches",
      noLabel: "Non, pas vraiment",
    },
    {
      key: "hasFamilyInFrance" as const,
      question: "Avez-vous de la famille en France ?",
      yesLabel: "Oui, de la famille en France",
      noLabel: "Non, ma famille est a l'etranger",
    },
    {
      key: "doesSport" as const,
      question: "Pratiquez-vous une activite sportive reguliere ?",
      yesLabel: "Oui, je fais du sport regulierement",
      noLabel: "Non, pas d'activite sportive reguliere",
    },
    {
      key: "hasRelaxation" as const,
      question: "Avez-vous des moments de detente reguliers ?",
      yesLabel: "Oui, j'ai des moments de detente",
      noLabel: "Non, peu ou pas de moments de detente",
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      {fields.map((field) => (
        <div key={field.key} className="flex flex-col gap-3">
          <Label className="text-base font-semibold text-foreground">
            {field.question}
          </Label>
          <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
            <Switch
              checked={value[field.key]}
              onCheckedChange={(v) => onChange({ ...value, [field.key]: v })}
              id={field.key}
            />
            <Label htmlFor={field.key} className="cursor-pointer text-sm text-card-foreground">
              {value[field.key] ? field.yesLabel : field.noLabel}
            </Label>
          </div>
        </div>
      ))}
    </div>
  )
}

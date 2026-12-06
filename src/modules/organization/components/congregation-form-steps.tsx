import { Check } from "lucide-react";
import * as S from "./organization.styles";

export const congregationFormSteps = ["Identificação", "Liderança e contato", "Endereço", "Revisão"];

export function CongregationFormSteps({ currentStep }: { currentStep: number }) {
  return (
    <S.StepHeader>
      <S.StepProgress>
        {congregationFormSteps.map((step, index) => (
          <S.Step key={step} $active={currentStep === index} $complete={currentStep > index}>
            <span>{currentStep > index ? <Check size={13} /> : index + 1}</span>
            {step}
          </S.Step>
        ))}
      </S.StepProgress>
    </S.StepHeader>
  );
}

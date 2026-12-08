import * as S from "./user-management.styles";

export function AccountantUnits({ options, selected = [] }: { options: { id: string; name: string }[]; selected?: string[] }) {
  return <S.AccountantUnits>
    <legend>Congregações autorizadas</legend>
    {options.map(unit => <label key={unit.id}>
      <input type="checkbox" name="accountantUnits" value={unit.id} defaultChecked={selected.includes(unit.id)} />
      {unit.name}
    </label>)}
  </S.AccountantUnits>;
}

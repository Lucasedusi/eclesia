import type { MemberListItem } from "../types/member.types";
import { memberStatusLabels } from "../utils/member-formatters";
import { getInitials } from "@/utils/person-name";
import { HeaderCard, Identity } from "./member-details-dialog.styles";
import { Status } from "./members.styles";

type Summary = Pick<MemberListItem, "fullName" | "memberCode" | "congregationName" | "regionName" | "memberStatus">;

export function MemberDetailIdentity({ member }: { member: Summary }) {
  return <HeaderCard>
    <Identity>
      <span aria-hidden="true">{getInitials(member.fullName)}</span>
      <div>
        <h3>{member.fullName}</h3>
        <p>{member.memberCode || "Sem código"} · {member.congregationName}{member.regionName && ` · ${member.regionName}`}</p>
      </div>
    </Identity>
    <Status $status={member.memberStatus}>{memberStatusLabels[member.memberStatus]}</Status>
  </HeaderCard>;
}

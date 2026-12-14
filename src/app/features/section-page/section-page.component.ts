import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

interface SectionInfo { title:string; eyebrow:string; description:string; icon:string; intro:string; items:string[]; }
const SECTIONS: Record<string,SectionInfo> = {
 'family-hub':{title:'Family Hub',eyebrow:'YOUR FAMILY SPACE',description:'A shared home for your family identity, family-wide information and the people connected to it.',icon:'✿',intro:'Your family space is ready to be configured.',items:['Family profile and identity','Family-wide preferences','Owner and administrator details']},
 members:{title:'Family Members',eyebrow:'YOUR FAMILY DIRECTORY',description:'Build a trusted directory of relatives and keep each person connected to the right family tree.',icon:'♧',intro:'Your member directory will appear here.',items:['Member profiles and contact details','Life events and biographies','Tree membership and visibility']},
 trees:{title:'Family Trees',eyebrow:'GENERATIONS CONNECTED',description:'Explore family branches and the relationships that connect generations.',icon:'⑂',intro:'Your family trees will appear here.',items:['Multiple trees within one family hub','Parent, child and spouse relationships','Tree-specific access permissions']},
 access:{title:'Access & Invitations',eyebrow:'SHARED WITH PERMISSION',description:'Control who can join your family hub and which family trees each approved member can access.',icon:'✉',intro:'Invitations and access requests will appear here.',items:['Pending invitations and access requests','Tree-level access approvals','Membership status and permissions']},
 moderators:{title:'Moderators',eyebrow:'TRUSTED FAMILY HELPERS',description:'Appoint trusted moderators who can submit proposed changes for owner review.',icon:'♙',intro:'Moderator assignments will appear here.',items:['Moderator assignments','Request submission history','Role and permission overview']},
 approvals:{title:'Approval Requests',eyebrow:'OWNER REVIEW CENTRE',description:'Review proposed changes before they become part of the approved family record.',icon:'✓',intro:'Pending changes and access requests will be shown here.',items:['Before-and-after change details','Approve or reject with comments','Decision history and audit trail']},
 activity:{title:'Activity History',eyebrow:'THE FAMILY RECORD',description:'Keep a transparent history of important family hub actions, requests and owner decisions.',icon:'◷',intro:'Your family activity will appear here.',items:['Member and moderator activity','Approval and access decisions','Searchable audit history']},
 settings:{title:'Settings',eyebrow:'MAKE IT YOURS',description:'Manage your personal preferences and the settings that shape your family workspace.',icon:'⚙',intro:'Your preferences will be available here.',items:['Light and dark appearance','Account and notification preferences','Family hub configuration']}
};
@Component({selector:'app-section-page',imports:[RouterLink],templateUrl:'./section-page.component.html',styleUrl:'./section-page.component.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class SectionPageComponent {
 private readonly route=inject(ActivatedRoute);
 protected readonly section=SECTIONS[this.route.snapshot.data['section'] as string] ?? SECTIONS['family-hub'];
}

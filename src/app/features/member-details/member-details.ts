import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FamilyMember, FamilyMembersService } from '../../core/services/family-members.service';
import { catchError, map, of, switchMap } from 'rxjs';

interface MemberDetailsState {
  member: FamilyMember | null;
  parents: FamilyMember[];
  spouses: FamilyMember[];
  children: FamilyMember[];
  errorMessage: string;
}

@Component({
  selector: 'app-member-details',
  imports: [RouterLink],
  templateUrl: './member-details.html',
  styleUrl: './member-details.scss',
})
export class MemberDetails implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly familyService = inject(FamilyMembersService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly member = signal<FamilyMember | null>(null);
  protected readonly parents = signal<FamilyMember[]>([]);
  protected readonly spouses = signal<FamilyMember[]>([]);
  protected readonly children = signal<FamilyMember[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal('');

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const memberId = Number(params.get('id'));

          this.isLoading.set(true);
          this.errorMessage.set('');

          // Clear the previous member while loading the next one.
          this.member.set(null);
          this.parents.set([]);
          this.spouses.set([]);
          this.children.set([]);

          if (!Number.isInteger(memberId) || memberId <= 0) {
            return of<MemberDetailsState>({
              member: null,
              parents: [],
              spouses: [],
              children: [],
              errorMessage: 'Invalid family member ID.',
            });
          }

          return this.familyService.getFamilyData().pipe(
            map((data) => {
              const selectedMember = data.members.find((item) => item.id === memberId);

              if (!selectedMember) {
                return {
                  member: null,
                  parents: [],
                  spouses: [],
                  children: [],
                  errorMessage: 'Family member not found.',
                };
              }

              return {
                member: selectedMember,
                parents: data.members.filter((item) => selectedMember.parentIds.includes(item.id)),
                spouses: data.members.filter((item) => selectedMember.spouseIds.includes(item.id)),
                children: data.members.filter((item) =>
                  selectedMember.childrenIds.includes(item.id),
                ),
                errorMessage: '',
              };
            }),
            catchError(() =>
              of<MemberDetailsState>({
                member: null,
                parents: [],
                spouses: [],
                children: [],
                errorMessage: 'Unable to load family member details.',
              }),
            ),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((state) => {
        this.member.set(state.member);
        this.parents.set(state.parents);
        this.spouses.set(state.spouses);
        this.children.set(state.children);
        this.errorMessage.set(state.errorMessage);
        this.isLoading.set(false);
      });
  }
}

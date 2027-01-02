import { Component, OnInit, inject } from '@angular/core';
import { environment } from '../environments/environment';
import { HealthService } from './core/services/health.service';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private readonly healthService = inject(HealthService);

  protected readonly environmentName = environment.name;
  protected readonly health = this.healthService;

  ngOnInit(): void {
    this.healthService.start();
  }
}

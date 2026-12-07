import { TestBed } from '@angular/core/testing';
import { createClient } from '@supabase/supabase-js';

import { SupabaseService } from './supabase.service';

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    auth: {},
    from: jest.fn(),
  })),
}));

describe('SupabaseService', () => {
  let service: SupabaseService;

  beforeEach(() => {
    jest.clearAllMocks();
    TestBed.configureTestingModule({});
    service = TestBed.inject(SupabaseService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should provide the Supabase client', () => {
    expect(service.client).toBeTruthy();
  });

  it('should initialize the Supabase client', () => {
    expect(createClient).toHaveBeenCalledTimes(1);
  });
});

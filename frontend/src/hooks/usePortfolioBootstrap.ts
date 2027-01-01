import { useCallback, useEffect, useState } from 'react';
import { getProfile, getProjects, getPublicSettings, getTechnologies } from '../lib/api';
import {
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
  FALLBACK_SETTINGS,
  FALLBACK_TECHNOLOGIES,
} from '../lib/fallbackData';
import type {
  DataSource,
  ProfileDto,
  ProjectSummaryDto,
  PublicSettingsDto,
  TechnologyDto,
} from '../lib/types';

export interface PortfolioBootstrapState {
  settings: PublicSettingsDto;
  allProjects: ProjectSummaryDto[];
  technologies: TechnologyDto[];
  profile: ProfileDto;
  settingsSource: DataSource;
  projectsSource: DataSource;
  technologiesSource: DataSource;
  profileSource: DataSource;
  isLoading: boolean;
  overallSource: DataSource;
  setSettings: React.Dispatch<React.SetStateAction<PublicSettingsDto>>;
  retryAll: () => void;
}

export function usePortfolioBootstrap(): PortfolioBootstrapState {
  const [settings, setSettings] = useState<PublicSettingsDto>(FALLBACK_SETTINGS);
  const [allProjects, setAllProjects] = useState<ProjectSummaryDto[]>(FALLBACK_PROJECTS);
  const [technologies, setTechnologies] = useState<TechnologyDto[]>(FALLBACK_TECHNOLOGIES);
  const [profile, setProfile] = useState<ProfileDto>(FALLBACK_PROFILE);

  const [settingsSource, setSettingsSource] = useState<DataSource>('fallback');
  const [projectsSource, setProjectsSource] = useState<DataSource>('fallback');
  const [technologiesSource, setTechnologiesSource] = useState<DataSource>('fallback');
  const [profileSource, setProfileSource] = useState<DataSource>('fallback');
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const retryAll = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);

    void Promise.allSettled([
      getPublicSettings(controller.signal),
      getProjects({}, controller.signal),
      getTechnologies(controller.signal),
      getProfile(controller.signal),
    ]).then(([settingsRes, projectsRes, techRes, profileRes]) => {
      if (controller.signal.aborted) return;

      if (settingsRes.status === 'fulfilled') {
        setSettings(settingsRes.value);
        setSettingsSource('live');
      } else {
        setSettingsSource('fallback');
      }

      if (projectsRes.status === 'fulfilled') {
        setAllProjects(projectsRes.value);
        setProjectsSource('live');
      } else {
        setProjectsSource('fallback');
      }

      if (techRes.status === 'fulfilled') {
        setTechnologies(techRes.value);
        setTechnologiesSource('live');
      } else {
        setTechnologiesSource('fallback');
      }

      if (profileRes.status === 'fulfilled') {
        setProfile(profileRes.value);
        setProfileSource('live');
      } else {
        setProfileSource('fallback');
      }

      setIsLoading(false);
    });

    return () => controller.abort();
  }, [reloadKey]);

  const overallSource: DataSource =
    settingsSource === 'live' && projectsSource === 'live' && profileSource === 'live'
      ? 'live'
      : 'fallback';

  return {
    settings,
    allProjects,
    technologies,
    profile,
    settingsSource,
    projectsSource,
    technologiesSource,
    profileSource,
    isLoading,
    overallSource,
    setSettings,
    retryAll,
  };
}

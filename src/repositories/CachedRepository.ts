import { ICache } from "../interfaces/ICache";
import { ICachedRepository } from "../interfaces/ICachedRepository";
import { ITeamMemberRepository } from "../interfaces/ITeamMemberRepository";
import { TeamMember } from "../models/TeamMember";

export default class CachedRepository implements ICachedRepository {
  constructor(
    private readonly _cache: ICache,
    private readonly _teamMemberRepository: ITeamMemberRepository,
    private readonly _key: string,
    private readonly _expiration: number
  ) {}

  async RefreshCache(): Promise<void> {
    this._cache.Delete(this._key);

    await this.GetTeamMembers();
  }

  async GetTeamMembers(): Promise<TeamMember[]> {
    if (this._cache.Has(this._key)) {
      return this._cache.Read(this._key);
    }

    const teamMembers = await this._teamMemberRepository.GetTeamMembers();

    try {
      await this._cache.Create(this._key, teamMembers, this._expiration);
    } catch (error) {
      // The team members are still usable when they can't be cached
      console.error("Failed to cache the team members", error);
    }

    return teamMembers;
  }
}

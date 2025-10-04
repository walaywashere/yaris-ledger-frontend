#!/usr/bin/env node
/**
 * Automated Semantic Versioning for Vercel Deployments
 * Database-backed versioning - fetches and updates version from backend API
 * Reliably increments version based on conventional commit messages
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Add fetch polyfill for Node.js environments that don't have it
if (!globalThis.fetch) {
  try {
    const { default: fetch } = await import('node-fetch');
    globalThis.fetch = fetch;
  } catch (error) {
    console.log('⚠️  node-fetch not available, using fallback');
    globalThis.fetch = async () => {
      throw new Error('fetch not available');
    };
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class AutoSemanticVersioning {
  constructor() {
    this.packageJsonPath = path.join(__dirname, '..', 'package.json');
    
    // Get API URL from environment or use default
    this.apiBaseUrl = this.getApiBaseUrl();
    
    // Conventional commit patterns for semantic versioning
    this.commitPatterns = {
      major: [
        /^BREAKING CHANGE:/i,
        /^feat!:/i,
        /^fix!:/i,
        /^refactor!:/i,
        /\bbreaking\b/i
      ],
      minor: [
        /^feat:/i,
        /^feature:/i,
        /^add:/i,
        /^implement:/i,
        /enhancement/i
      ],
      patch: [
        /^fix:/i,
        /^bug:/i,
        /^security:/i,
        /^perf:/i,
        /^style:/i,
        /^refactor:/i,
        /^test:/i,
        /^chore:/i,
        /^docs:/i,
        /^update:/i,
        /improve/i,
        /optimize/i
      ]
    };
  }

  /**
   * Get API base URL from environment
   */
  getApiBaseUrl() {
    // For Vercel builds, use production API
    if (process.env.VERCEL_ENV === 'production') {
      return 'https://yari-sales-ledger-production.up.railway.app';
    }
    
    // For preview/development, use environment variable or local
    if (process.env.VITE_API_URL) {
      return process.env.VITE_API_URL;
    }
    
    return 'http://localhost:4000';
  }

  /**
   * Fetch current version from database via API
   */
  async getCurrentVersionFromDatabase() {
    try {
      const response = await fetch(`${this.apiBaseUrl}/api/version`);
      
      if (!response.ok) {
        console.log(`⚠️  API response not ok: ${response.status}`);
        return null;
      }

      const data = await response.json();
      
      if (data.success && data.data) {
        console.log(`📋 Current version from database: v${data.data.version}`);
        return {
          version: data.data.version,
          commit: data.data.commit,
          lastUpdated: data.data.lastUpdated,
          environment: data.data.environment
        };
      }
      
      return null;
    } catch (error) {
      console.log(`⚠️  Error fetching version from database: ${error.message}`);
      return null;
    }
  }

  /**
   * Update version in database via API
   */
  async updateVersionInDatabase(newVersion, commitInfo) {
    try {
      const response = await fetch(`${this.apiBaseUrl}/api/version`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          version: newVersion,
          commit: commitInfo.hash,
          environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
          deploymentId: process.env.VERCEL_DEPLOYMENT_ID || '',
          automated: true,
          previousVersion: commitInfo.previousVersion || 'unknown'
        })
      });

      if (!response.ok) {
        console.log(`⚠️  Failed to update database: ${response.status}`);
        const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
        console.log(`   Error: ${errorData.message}`);
        return false;
      }

      const data = await response.json();
      
      if (data.success) {
        console.log(`✅ Version updated in database: v${newVersion}`);
        return true;
      } else {
        console.log(`❌ Database update failed: ${data.message}`);
        return false;
      }
      
    } catch (error) {
      console.log(`❌ Error updating database: ${error.message}`);
      return false;
    }
  }

  /**
   * Get service token for API authentication
   * In production, this could be a service account token
   */
  getServiceToken() {
    // For now, skip authentication for version updates
    // In production, you might want to use a service token
    return null;
  }

  /**
   * Get current version with fallback strategy
   */
  async getCurrentVersion() {
    // Try to get version from database first
    const dbVersion = await this.getCurrentVersionFromDatabase();
    if (dbVersion) {
      return dbVersion.version;
    }

    // Fallback to package.json
    try {
      const packageJson = JSON.parse(fs.readFileSync(this.packageJsonPath, 'utf8'));
      console.log(`📦 Fallback to package.json version: v${packageJson.version}`);
      return packageJson.version || '1.0.0';
    } catch (error) {
      console.log('📦 No package.json found, starting with v1.0.0');
      return '1.0.0';
    }
  }

  /**
   * Get the last deployed version from database or git tags
   */
  async getLastDeployedVersion() {
    // Try to get version from database first
    const dbVersion = await this.getCurrentVersionFromDatabase();
    if (dbVersion) {
      console.log(`📋 Last deployed version (database): v${dbVersion.version}`);
      return dbVersion.version;
    }

    // Fallback to git tags
    try {
      const lastTag = execSync('git describe --tags --abbrev=0 --match="v*" 2>/dev/null || echo ""', { 
        encoding: 'utf8' 
      }).trim();
      
      if (lastTag && lastTag.startsWith('v')) {
        const version = lastTag.replace(/^v/, '');
        console.log(`🏷️  Last deployed version (git tag): v${version}`);
        return version;
      }
    } catch (error) {
      // Git tag method failed
    }

    // Final fallback to current version
    const currentVersion = await this.getCurrentVersion();
    console.log(`📋 Using current version as baseline: v${currentVersion}`);
    return currentVersion;
  }

  /**
   * Get all commits since the last deployed version
   */
  getCommitsSinceLastVersion() {
    try {
      const lastVersion = this.getLastDeployedVersion();
      
      // For production deployments, analyze only the most recent commit
      if (process.env.VERCEL_ENV === 'production') {
        const gitCommand = 'git log --oneline -1 --pretty=format:"%s"';
        const commits = execSync(gitCommand, { encoding: 'utf8' });
        const commitList = commits.split('\n').filter(commit => commit.trim());
        
        console.log(`🔍 Analyzing latest commit for version bump`);
        return commitList;
      }
      
      // For local or preview, try to get commits since last tag
      try {
        const gitCommand = `git log v${lastVersion}..HEAD --pretty=format:"%s"`;
        const commits = execSync(gitCommand, { encoding: 'utf8' });
        const commitList = commits.split('\n').filter(commit => commit.trim());
        
        if (commitList.length > 0) {
          console.log(`🔍 Found ${commitList.length} commits since v${lastVersion}`);
          return commitList;
        }
      } catch (error) {
        // Tag not found, analyze recent commits
      }
      
      // Fallback: analyze only the most recent commit
      const gitCommand = 'git log --oneline -1 --pretty=format:"%s"';
      const commits = execSync(gitCommand, { encoding: 'utf8' });
      const commitList = commits.split('\n').filter(commit => commit.trim());
      
      console.log(`🔍 Analyzing latest commit (fallback)`);
      return commitList;
      
    } catch (error) {
      console.log('⚠️  Error getting git commits:', error.message);
      return [];
    }
  }

  /**
   * Analyze commits to determine version bump type
   */
  analyzeCommitsForVersionBump(commits) {
    if (commits.length === 0) {
      console.log('📝 No commits to analyze, defaulting to patch increment');
      return 'patch';
    }

    console.log('\n🔍 Analyzing commits for semantic version bump:');
    
    let versionBump = 'patch'; // Default to patch

    for (const commit of commits) {
      console.log(`   📝 "${commit}"`);
      
      // Check for major changes (breaking changes)
      for (const pattern of this.commitPatterns.major) {
        if (pattern.test(commit)) {
          console.log(`   🚨 MAJOR change detected`);
          return 'major'; // Major takes precedence
        }
      }
      
      // Check for minor changes (new features)
      for (const pattern of this.commitPatterns.minor) {
        if (pattern.test(commit)) {
          console.log(`   ✨ MINOR change detected`);
          versionBump = 'minor'; // Minor overrides patch
        }
      }
      
      // Patch changes (don't override higher precedence bumps)
      if (versionBump === 'patch') {
        for (const pattern of this.commitPatterns.patch) {
          if (pattern.test(commit)) {
            console.log(`   🔧 PATCH change detected`);
            break;
          }
        }
      }
    }
    
    console.log(`\n🎯 Final version bump decision: ${versionBump.toUpperCase()}\n`);
    return versionBump;
  }

  /**
   * Increment version based on bump type
   */
  incrementVersion(version, bumpType) {
    const [major, minor, patch] = version.split('.').map(Number);
    
    switch (bumpType) {
      case 'major':
        return `${major + 1}.0.0`;
      case 'minor':
        return `${major}.${minor + 1}.0`;
      case 'patch':
      default:
        return `${major}.${minor}.${patch + 1}`;
    }
  }

  /**
   * Update version in database and local files
   */
  async updateVersionFiles(newVersion, commitInfo) {
    const success = [];
    
    // Update database version (primary source of truth)
    const dbUpdateSuccess = await this.updateVersionInDatabase(newVersion, {
      ...commitInfo,
      previousVersion: commitInfo.previousVersion
    });
    
    if (dbUpdateSuccess) {
      success.push('database');
    }
    
    // Update package.json (if we have write access)
    try {
      const packageJson = JSON.parse(fs.readFileSync(this.packageJsonPath, 'utf8'));
      packageJson.version = newVersion;
      fs.writeFileSync(this.packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n');
      console.log(`📦 Updated package.json to v${newVersion}`);
      success.push('package.json');
    } catch (error) {
      console.log(`⚠️  Could not update package.json: ${error.message}`);
    }

    // Create/update version.json for local fallback
    try {
      const versionData = {
        version: newVersion,
        lastUpdated: new Date().toISOString(),
        environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
        commit: commitInfo.hash,
        commitDate: commitInfo.date,
        branch: commitInfo.branch || 'main',
        deployment: {
          vercel: !!process.env.VERCEL,
          deploymentId: process.env.VERCEL_DEPLOYMENT_ID || null,
          url: process.env.VERCEL_URL || null
        }
      };
      
      const versionFilePath = path.join(__dirname, '..', 'version.json');
      fs.writeFileSync(versionFilePath, JSON.stringify(versionData, null, 2) + '\n');
      console.log(`💾 Updated version.json to v${newVersion}`);
      success.push('version.json');
    } catch (error) {
      console.log(`⚠️  Could not update version.json: ${error.message}`);
    }

    return success.length > 0;
  }

  /**
   * Generate build info for the application
   */
  generateBuildInfo(version, commitInfo) {
    const buildInfo = {
      version: version,
      buildDate: new Date().toISOString(),
      buildTime: Date.now(),
      commit: commitInfo.hash,
      commitDate: commitInfo.date,
      branch: commitInfo.branch || 'main',
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
      deployment: {
        vercel: !!process.env.VERCEL,
        deploymentId: process.env.VERCEL_DEPLOYMENT_ID || null,
        deploymentUrl: process.env.VERCEL_URL || null
      }
    };

    // Write to public folder (always available)
    const publicPath = path.join(__dirname, '..', 'public', 'build-info.json');
    const publicDir = path.dirname(publicPath);
    
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }
    
    fs.writeFileSync(publicPath, JSON.stringify(buildInfo, null, 2) + '\n');
    console.log(`✅ Generated build-info.json: v${version}`);
    
    return buildInfo;
  }

  /**
   * Get current Git commit information
   */
  getCommitInfo() {
    try {
      const hash = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
      const date = execSync('git log -1 --format=%cI', { encoding: 'utf8' }).trim();
      const branch = process.env.VERCEL_GIT_COMMIT_REF || 
                    process.env.GITHUB_REF_NAME || 
                    execSync('git branch --show-current', { encoding: 'utf8' }).trim();
      
      return { hash, date, branch };
    } catch (error) {
      const now = new Date();
      return {
        hash: now.getTime().toString(36).substring(-7),
        date: now.toISOString(),
        branch: 'main'
      };
    }
  }

  /**
   * Main execution function
   */
  async run() {
    console.log('🚀 Automated Semantic Versioning Starting...');
    console.log('📂 Working directory:', path.dirname(__dirname));
    console.log('🌍 Environment:', process.env.VERCEL_ENV || process.env.NODE_ENV || 'development');
    console.log('🔧 Vercel deployment:', !!process.env.VERCEL);
    console.log('🗄️  API Base URL:', this.apiBaseUrl);
    
    const commitInfo = this.getCommitInfo();
    console.log('📊 Git info:', commitInfo);

    // Get current version from database
    const currentVersion = await this.getCurrentVersion();
    
    // For production deployments, always do semantic versioning
    if (process.env.VERCEL_ENV === 'production') {
      console.log('\n🎯 Production deployment detected - performing database-backed semantic versioning');
      
      // Get commits to analyze
      const commits = this.getCommitsSinceLastVersion();
      
      // Determine version bump
      const bumpType = this.analyzeCommitsForVersionBump(commits);
      
      // Calculate new version
      const baseVersion = await this.getLastDeployedVersion();
      const newVersion = this.incrementVersion(baseVersion, bumpType);
      
      console.log(`📈 Version increment: v${baseVersion} → v${newVersion} (${bumpType.toUpperCase()})`);
      
      // Update version in database and files
      const updateSuccess = await this.updateVersionFiles(newVersion, {
        ...commitInfo,
        previousVersion: baseVersion
      });
      
      if (updateSuccess) {
        // Generate build info
        this.generateBuildInfo(newVersion, commitInfo);
        
        console.log(`\n✅ Database-backed versioning complete! New version: v${newVersion}`);
        return newVersion;
      } else {
        console.log('⚠️  Database update failed, but continuing with local version');
        // Still generate build info with new version
        this.generateBuildInfo(newVersion, commitInfo);
        return newVersion;
      }
      
    } else {
      // For preview/development builds
      const buildNumber = Math.floor(Date.now() / 1000);
      const previewVersion = `${currentVersion}-preview.${buildNumber}`;
      
      console.log(`📋 Preview/development build: v${previewVersion}`);
      
      // Generate build info for preview
      this.generateBuildInfo(previewVersion, commitInfo);
      
      return previewVersion;
    }
  }
}

// Execute if run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const versioning = new AutoSemanticVersioning();
  versioning.run().catch(error => {
    console.error('❌ Semantic versioning error:', error);
    process.exit(1);
  });
}

export default AutoSemanticVersioning;
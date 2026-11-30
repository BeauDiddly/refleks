// Package playlists reads the training packs (playlists) Kovaak's stores on
// disk so features can scope their analysis to the scenarios in a pack.
package playlists

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"refleks/internal/constants"
	"refleks/internal/models"
	appsettings "refleks/internal/settings"
)

// maxPlaylistFileBytes guards against reading unexpectedly large files.
const maxPlaylistFileBytes = 4 << 20

// Dir returns the Kovaak's playlists directory for an install directory, or ""
// when the install directory is not configured.
func Dir(installDir string) string {
	installDir = appsettings.NormalizeInstallDir(installDir)
	if installDir == "" {
		return ""
	}
	return filepath.Join(
		installDir,
		constants.KovaaksDataDirName,
		constants.KovaaksSavedDirName,
		constants.KovaaksSaveGamesDirName,
		constants.KovaaksPlaylistsDirName,
	)
}

// List reads every playlist JSON file in dir. A missing directory yields an
// empty list. Files that cannot be parsed, or that list no scenarios, are
// skipped so one bad file never hides the rest.
func List(dir string) ([]models.KovaaksPlaylist, error) {
	if strings.TrimSpace(dir) == "" {
		return []models.KovaaksPlaylist{}, nil
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		if os.IsNotExist(err) {
			return []models.KovaaksPlaylist{}, nil
		}
		return nil, err
	}

	playlists := make([]models.KovaaksPlaylist, 0, len(entries))
	for _, entry := range entries {
		if entry.IsDir() || !strings.EqualFold(filepath.Ext(entry.Name()), ".json") {
			continue
		}
		info, err := entry.Info()
		if err != nil || info.Size() > maxPlaylistFileBytes {
			continue
		}
		data, err := os.ReadFile(filepath.Join(dir, entry.Name()))
		if err != nil {
			continue
		}
		playlist, ok := Parse(data, entry.Name())
		if !ok {
			continue
		}
		playlists = append(playlists, playlist)
	}

	sort.SliceStable(playlists, func(i, j int) bool {
		a, b := strings.ToLower(playlists[i].Name), strings.ToLower(playlists[j].Name)
		if a != b {
			return a < b
		}
		return playlists[i].FileName < playlists[j].FileName
	})
	return playlists, nil
}

// Parse decodes one playlist file. Key lookups are case-insensitive and accept
// the spellings seen across Kovaak's versions; ok is false when the file is not
// a playlist with at least one scenario.
func Parse(data []byte, fileName string) (models.KovaaksPlaylist, bool) {
	var raw map[string]any
	if err := json.Unmarshal(data, &raw); err != nil {
		return models.KovaaksPlaylist{}, false
	}

	list, _ := lookup(raw, "scenarioList", "scenarios", "scenario_list").([]any)
	seen := make(map[string]struct{}, len(list))
	scenarios := make([]string, 0, len(list))
	for _, item := range list {
		var name string
		switch v := item.(type) {
		case string:
			name = v
		case map[string]any:
			name, _ = lookup(v, "scenario_name", "scenarioName", "name").(string)
		}
		name = strings.TrimSpace(name)
		if name == "" {
			continue
		}
		key := strings.ToLower(name)
		if _, dup := seen[key]; dup {
			continue
		}
		seen[key] = struct{}{}
		scenarios = append(scenarios, name)
	}
	if len(scenarios) == 0 {
		return models.KovaaksPlaylist{}, false
	}

	name, _ := lookup(raw, "playlistName", "playlist_name", "name").(string)
	name = strings.TrimSpace(name)
	if name == "" {
		name = strings.TrimSuffix(fileName, filepath.Ext(fileName))
	}
	sharecode, _ := lookup(raw, "playlistCode", "sharecode", "shareCode", "playlist_code").(string)

	return models.KovaaksPlaylist{
		Name:      name,
		FileName:  fileName,
		Sharecode: strings.TrimSpace(sharecode),
		Scenarios: scenarios,
	}, true
}

func lookup(m map[string]any, keys ...string) any {
	for _, key := range keys {
		if v, ok := m[key]; ok {
			return v
		}
	}
	for _, key := range keys {
		for k, v := range m {
			if strings.EqualFold(k, key) {
				return v
			}
		}
	}
	return nil
}

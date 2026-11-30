package playlists

import (
	"os"
	"path/filepath"
	"testing"
)

func TestParseKovaaksPlaylist(t *testing.T) {
	data := []byte(`{
		"playlistName": "Daily Warmup",
		"playlistCode": "KovaaKsWarmupCode",
		"scenarioList": [
			{"scenario_name": "1w6ts reload v2", "play_Count": 2},
			{"scenario_name": "Air Pure Medium", "play_Count": 1},
			{"scenario_name": "1W6TS Reload v2", "play_Count": 1},
			{"scenario_name": "  ", "play_Count": 1}
		]
	}`)
	got, ok := Parse(data, "Daily Warmup.json")
	if !ok {
		t.Fatal("expected playlist to parse")
	}
	if got.Name != "Daily Warmup" || got.Sharecode != "KovaaKsWarmupCode" {
		t.Fatalf("unexpected header: %+v", got)
	}
	want := []string{"1w6ts reload v2", "Air Pure Medium"}
	if len(got.Scenarios) != len(want) {
		t.Fatalf("scenarios = %v, want %v", got.Scenarios, want)
	}
	for i := range want {
		if got.Scenarios[i] != want[i] {
			t.Fatalf("scenarios = %v, want %v", got.Scenarios, want)
		}
	}
}

func TestParseFallsBackToFileNameAndAlternateKeys(t *testing.T) {
	got, ok := Parse([]byte(`{"Scenarios": ["A", {"scenarioName": "B"}]}`), "My Pack.json")
	if !ok || got.Name != "My Pack" || len(got.Scenarios) != 2 {
		t.Fatalf("unexpected result ok=%v %+v", ok, got)
	}
}

func TestParseRejectsNonPlaylists(t *testing.T) {
	for _, input := range []string{`not json`, `{"playlistName": "Empty", "scenarioList": []}`, `[]`} {
		if _, ok := Parse([]byte(input), "x.json"); ok {
			t.Fatalf("expected %q to be rejected", input)
		}
	}
}

func TestListSkipsBadFilesAndSorts(t *testing.T) {
	dir := t.TempDir()
	write := func(name, content string) {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("b.json", `{"playlistName": "beta", "scenarioList": [{"scenario_name": "X"}]}`)
	write("a.json", `{"playlistName": "Alpha", "scenarioList": [{"scenario_name": "Y"}]}`)
	write("broken.json", `{`)
	write("notes.txt", `{"playlistName": "Ignored", "scenarioList": [{"scenario_name": "Z"}]}`)

	got, err := List(dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[0].Name != "Alpha" || got[1].Name != "beta" {
		t.Fatalf("unexpected playlists: %+v", got)
	}
}

func TestListMissingDirectory(t *testing.T) {
	got, err := List(filepath.Join(t.TempDir(), "missing"))
	if err != nil || len(got) != 0 {
		t.Fatalf("got %v, %v", got, err)
	}
	if got, err := List(""); err != nil || len(got) != 0 {
		t.Fatalf("got %v, %v", got, err)
	}
}

func TestDir(t *testing.T) {
	if Dir("") != "" {
		t.Fatal("expected empty dir for empty install dir")
	}
	want := filepath.Join("games", "FPSAimTrainer", "FPSAimTrainer", "Saved", "SaveGames", "Playlists")
	if got := Dir(filepath.Join("games", "FPSAimTrainer")); got != want {
		t.Fatalf("Dir = %q, want %q", got, want)
	}
}

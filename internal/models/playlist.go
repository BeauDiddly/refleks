package models

// KovaaksPlaylist is a training pack saved locally by Kovaak's.
type KovaaksPlaylist struct {
	Name      string   `json:"name"`
	FileName  string   `json:"fileName"`
	Sharecode string   `json:"sharecode,omitempty"`
	Scenarios []string `json:"scenarios"`
}

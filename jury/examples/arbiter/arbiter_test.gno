package arbiter

import "testing"

func TestRenderHome(t *testing.T) {
	if got := Render(""); got == "" {
		t.Fatal("empty home page")
	}
}

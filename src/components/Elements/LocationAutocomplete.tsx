import { useEffect, useState, useMemo } from "react";
import { Autocomplete, TextField } from "@mui/material";
import debounce from "lodash.debounce";
import { fetchPlaceSuggestions } from "../../api/crudFactory";

interface SuggestionOption {
  label: string;
  mainText: string;
}

const PlaceAutocomplete = ({
  label,
  value,
  onChange,
  error,
  helperText,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  error?: boolean;
  helperText?: string;
  disabled?: boolean;
}) => {
  const [options, setOptions] = useState<SuggestionOption[]>([]);
  const [inputValue, setInputValue] = useState(value);

  useEffect(() => {
    setInputValue(value);
  }, [value]);

  const fetchSuggestionsDebounced = useMemo(
    () =>
      debounce(async (input: string) => {
        if (input.trim()) {
          const results = await fetchPlaceSuggestions(input);
          setOptions(results);
        } else {
          setOptions([]);
        }
      }, 400),
    []
  );

  // Revert uncommitted free text; keep the last selected/form value.
  const handleBlur = () => {
    if (inputValue === value) return;

    const isValidOption = options.some(
      (option) => option.label === inputValue || option.mainText === inputValue
    );
    if (isValidOption) return;

    setInputValue(value);
  };

  return (
    <Autocomplete
      freeSolo
      disabled={disabled}
      options={options}
      getOptionLabel={(option) =>
        typeof option === "string" ? option : option.label
      }
      componentsProps={{
        paper: {
          sx: {
            fontFamily: "Urbanist",
            fontSize: "0.9rem",
          },
        },
      }}
      filterOptions={(x) => x}
      inputValue={inputValue}
      onInputChange={(_e, newInputValue, reason) => {
        setInputValue(newInputValue);
        if (reason === "input") {
          fetchSuggestionsDebounced(newInputValue);
        }
      }}
      onChange={(_e, newValue) => {
        if (typeof newValue === "string") {
          setInputValue(newValue);
          onChange(newValue);
        } else if (newValue) {
          setInputValue(newValue.mainText);
          onChange(newValue.mainText);
        } else {
          setInputValue("");
          onChange("");
        }
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          error={error}
          helperText={helperText}
          size="small"
          onBlur={handleBlur}
          InputLabelProps={{
            sx: {
              fontSize: "0.95rem",
              fontFamily: "Urbanist",
            },
          }}
          InputProps={{
            ...params.InputProps,
            sx: {
              fontSize: "0.9rem",
              borderRadius: "6px",
              fontFamily: "Urbanist",
            },
          }}
          sx={{
            "& .MuiInputLabel-root": {
              fontFamily: "Urbanist",
              fontSize: "0.9rem",
            },
            "& .MuiOutlinedInput-root": {
              "& fieldset": { borderColor: "#cfd8dc" },
              "&:hover fieldset": { borderColor: "#3f51b5" },
              "&.Mui-focused fieldset": { borderColor: "#3f51b5" },
            },
            "& .MuiFormHelperText-root": { fontSize: "0.75rem" },
          }}
        />
      )}
    />
  );
};

export default PlaceAutocomplete;
